require "json"
require "nokogiri"
require "set"

root = File.join(ARGV.fetch(0, "_site"), "coauthors")
data = JSON.parse(File.read(File.join(root, "directory.json")))
html = ->(path) { Nokogiri::HTML(File.read(File.join(root, path, "index.html"))) }
hrefs = ->(doc, selector) { doc.css(selector).map { |a| a["href"] }.to_set }
works = data.fetch("papers").to_h { |w| [w.fetch("id"), w.fetch("url")] }
index = html.call(".")
paths = hrefs.call(index, "#co-results .co-name")
raise "Incomplete people index" unless paths.length == data.fetch("people").length
paper_links = hrefs.call(html.call("papers"), ".co-paper-list a")
raise "Incomplete publication index" unless works.values.all? { |url| paper_links.include?(url) }
accounts = hrefs.call(html.call("accounts"), ".co-handle")
data.fetch("people").each do |p|
  id = p.fetch("id")
  raise "Missing index link: #{id}" unless paths.include?("/coauthors/#{id}/")
  doc = html.call(id)
  raise "Incorrect heading: #{id}" unless doc.at_css("h1")&.text&.strip == p.fetch("name")
  raise "Site owner's sidebar on collaborator profile: #{id}" if doc.at_css("#main .sidebar")
  links = hrefs.call(doc, ".co-person a")
  pubs = hrefs.call(doc, ".co-works a")
  raise "Shared publication mismatch: #{id}" unless pubs == p.fetch("papers").map { |key| works.fetch(key) }.to_set
  p.fetch("profiles").each do |link|
    url = link.fetch("url")
    raise "Missing profile: #{id}" unless links.include?(url)
    next if link.fetch("label").match?(/\A(?:Wikipedia|Wikidata|ORCID)/)
    raise "Missing social account: #{id}" unless accounts.include?(url)
  end
  raise "Missing contact: #{id}" if p["contact"] && !links.include?(p["contact"].fetch("url"))
end
puts "Verified static people, publication and account pages for #{paths.length} co-authors."
