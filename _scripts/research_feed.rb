# Build a read-only catalogue from the public Pages artifact, never from the workspace.
require "date"
require "digest"
require "json"
require "nokogiri"
require "yaml"

ORIGIN = "https://danielthiloschroeder.org"
site = ARGV.fetch(0)
archive = lambda do |name|
  Nokogiri::HTML(File.read(File.join(site, name, "index.html"))).at_css("#main .archive") ||
    raise("Missing public #{name} archive")
end
def absolute(url)
  url = ORIGIN + url if url.start_with?("/") && !url.start_with?("//")
  raise "Expected public HTTPS link: #{url}" unless url.start_with?("https://")
  url
end
def plain(node)
  node.text.gsub(/\s+/, " ").strip
end
def record(group, identity, title:, date:, display:, source:, short:, detail:, extra: false)
  raise "Missing fields for #{identity}" if [identity,title,date,display,short,source].any? { |v| v.to_s.empty? }
  raise "Invalid date #{date}" unless date.match?(/\A\d{4}(-\d{2}){0,2}\z/)
  {key: "#{group}-#{Digest::SHA256.hexdigest(identity)[0,24]}", group: group, title: title,
   date: date, display: display, source: absolute(source), short: short, detail: detail, extra: extra}
end

records = []
event_links = {}
[["talks","events","event"], ["publications","publications","paper"]].each do |collection, index, group|
  links = archive.call(index).css("a[href]").map { |a| a["href"].delete_prefix(ORIGIN) }
  Dir["_#{collection}/*.md"].sort.each do |path|
    header = File.read(path)[/\A---\r?\n(.*?)\r?\n---(?:\r?\n|\z)/m,1]
    next unless header
    m = YAML.safe_load(header, permitted_classes: [Date, Time])
    next unless m["published"] != false && links.include?(m.fetch("permalink")) && m["venue"]
    date = m.fetch("date").to_s[0,10]
    date = date[0,4] if m["timeline_precision"] == "year"
    source = absolute(m.fetch("permalink"))
    key = m["timeline_id"] || Array(m["redirect_from"]).first || m["permalink"]
    display = m["date_display"] || (group == "event" ? Date.iso8601(date).strftime("%B %-d, %Y") : date)
    records << record(group,key,title: m.fetch("title"),date: date,display: display,source: source,
      short: group == "event" ? m["venue"] : m["title"], detail: [m["role"] || m["type"],m["venue"]].compact.join(" · "))
    event_links[source] = date if group == "event"
  end
end
YAML.safe_load(File.read("_data/events.yml"), permitted_classes: [Date]).each do |e|
  source = absolute(e.fetch("url"))
  date = (e["timeline_date"] || e.fetch("date")).to_s
  event_links[source] = date
  records << record("event", e.fetch("id"), title: e.fetch("title"),date: date,
    display: e["date_display"] || Date.iso8601(date).strftime("%B %-d, %Y"),source: source,
    short: e.fetch("venue"), detail: [e["role"],e["summary"]].compact.join(" · "),
    extra: !!(e["role"] =~ /participant|guest|attendee/i))
end

archive.call("projects").xpath("./ul/li").each do |li|
  heading = li.at_css("strong")
  title = plain(heading)
  meta = plain(li.at_css("em"))
  display = meta.split(" · ").first
  section = li.parent.xpath("preceding-sibling::h2[1]").first
  source = heading.at_css("a")&.attr("href") || "/projects/##{heading['id'] || section&.attr('id')}"
  raise "Missing project anchor: #{title}" if source.end_with?("#")
  short = title.split(" - ",2).first
  description = li.at_css("em").xpath("following-sibling::node()").take_while { |n| n.name != "p" }.map(&:text).join.gsub(/\s+/, " ").strip
  records << record("project",li["id"] || source,title: title,date: display[/\d{4}/],display: display,
    source: source,short: short,detail: description.empty? ? meta : description)
end

archive.call("media").xpath("./ul/li").each do |li|
  year = li.parent.xpath("preceding-sibling::h2[1]").first
  next unless year && plain(year).match?(/\A\d{4}\z/)
  outlet = plain(li.at_css("strong"))
  display, text = plain(li).delete_prefix(outlet).strip.match(/\A\(([^)]+)\):\s*(.+)\z/)&.captures ||
    raise("Missing media date: #{outlet}")
  links = li.css("a[href]").map { |a| absolute(a["href"]) }
  next if links.any? { |url| url.start_with?(ORIGIN + "/talks/") }
  month, day, y = display.match(/([A-Za-z]+)\s+(?:(\d{1,2})(?:[-–]\d{1,2})?,?\s+)?(\d{4})\z/)&.captures ||
    raise("Unrecognised date: #{display}")
  month_no = Date::MONTHNAMES.index(month) || raise("Invalid month: #{month}")
  date = Date.new(y.to_i,month_no,day ? day.to_i : 1).strftime(day ? "%Y-%m-%d" : "%Y-%m")
  next if links.any? { |url| event_links[url] == date }
  anchor = li.at_css("span[id]")&.attr("id") || li["id"]
  source = anchor ? "/media/##{anchor}" : links.first
  raise "Add a stable anchor for #{outlet}: #{display}" unless source
  title, detail = text.split(/ [—-] /,2)
  records << record("media",anchor || source,title: title,date: date,display: display,source: source,
    short: outlet,detail: detail || text,extra: true)
end

raise "Duplicate public identities" unless records.map { |r| r[:key] }.uniq.size == records.size
%w[event paper project media].each { |kind| raise "Empty #{kind} archive" unless records.any? { |r| r[:group] == kind } }
output = File.join(site,"research-records.json")
File.write(output,JSON.generate({version: 1,records: records.sort_by { |r| r[:key] }}))
puts "Published #{records.size} records to #{output}"
