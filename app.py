import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 300  # Cache for 5 minutes

# In-memory cache for parsed updates
feed_cache = {
    "data": None,
    "last_fetched": 0
}

def clean_html_tags(html_text):
    """Remove HTML tags to get plain text representation."""
    if not html_text:
        return ""
    # Replace common block elements with spaces
    text = re.sub(r'</?(p|div|h1|h2|h3|h4|h5|h6|li|tr|ul|ol)>', ' ', html_text)
    # Remove all other HTML tags
    text = re.sub(r'<[^<]+?>', '', text)
    # Decode common HTML entities
    entities = {
        "&amp;": "&",
        "&lt;": "<",
        "&gt;": ">",
        "&quot;": '"',
        "&apos;": "'",
        "&#39;": "'",
        "&nbsp;": " "
    }
    for entity, char in entities.items():
        text = text.replace(entity, char)
    
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def parse_release_notes():
    """Fetch and parse the XML feed, splitting entries by h3 headers."""
    req = urllib.request.Request(
        FEED_URL, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    all_updates = []
    
    for idx, entry in enumerate(entries):
        date_str = entry.find('atom:title', ns).text
        updated_raw = entry.find('atom:updated', ns).text
        
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        link = link_elem.attrib.get('href') if link_elem is not None else FEED_URL
        
        # If link doesn't end with specific anchor, try to add date anchor if id has it
        entry_id = entry.find('atom:id', ns).text
        anchor = ""
        if "#" in entry_id:
            anchor = entry_id.split("#")[-1]
            if "#" not in link:
                link = f"{link}#{anchor}"
                
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Split content by <h3> headers to get individual updates
        parts = re.split(r'(<h3>.*?</h3>)', content_html, flags=re.DOTALL)
        
        # The first item in parts is content preceding any h3 (usually empty/whitespace)
        # Remaining items alternate: h3_tag, content_after_h3, h3_tag, content_after_h3
        current_type = "Update"
        
        # If there are no h3 tags at all, treat the entire content as one update
        if len(parts) <= 1:
            clean_desc = clean_html_tags(content_html)
            all_updates.append({
                "id": f"update_{idx}_0",
                "date": date_str,
                "updated_iso": updated_raw,
                "type": "Update",
                "content_html": content_html,
                "description_text": clean_desc,
                "link": link
            })
            continue
            
        sub_idx = 0
        for i in range(1, len(parts), 2):
            h3_tag = parts[i].strip()
            # Extract content text inside <h3>...</h3>
            m = re.match(r'<h3>(.*?)</h3>', h3_tag)
            type_label = m.group(1).strip() if m else "Update"
            
            # Skip deprecations
            if type_label.lower() == 'deprecated':
                continue
            
            # The body content follows the h3 tag
            body_html = parts[i+1].strip() if i+1 < len(parts) else ""
            clean_desc = clean_html_tags(body_html)
            
            # Formulate unique ID for front-end selection
            unique_id = f"update_{idx}_{sub_idx}"
            
            all_updates.append({
                "id": unique_id,
                "date": date_str,
                "updated_iso": updated_raw,
                "type": type_label,
                "content_html": body_html,
                "description_text": clean_desc,
                "link": link
            })
            sub_idx += 1
            
    return all_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/updates')
def get_updates():
    force_refresh = request.args.get('force', '').lower() == 'true'
    current_time = time.time()
    
    # Return from cache if valid
    if not force_refresh and feed_cache["data"] is not None and (current_time - feed_cache["last_fetched"] < CACHE_DURATION):
        return jsonify({
            "success": True,
            "cached": True,
            "last_fetched": feed_cache["last_fetched"],
            "updates": feed_cache["data"]
        })
        
    try:
        updates = parse_release_notes()
        feed_cache["data"] = updates
        feed_cache["last_fetched"] = current_time
        return jsonify({
            "success": True,
            "cached": False,
            "last_fetched": current_time,
            "updates": updates
        })
    except Exception as e:
        # If fetch fails but we have cached data, return cache as fallback
        if feed_cache["data"] is not None:
            return jsonify({
                "success": True,
                "cached": True,
                "fallback": True,
                "last_fetched": feed_cache["last_fetched"],
                "updates": feed_cache["data"],
                "error": str(e)
            })
        return jsonify({
            "success": False,
            "error": f"Failed to retrieve or parse release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Run local server
    app.run(host='127.0.0.1', port=5000, debug=True)
