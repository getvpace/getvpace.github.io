import {existsSync, readFileSync, writeFileSync} from 'node:fs';
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const official = r => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name);

const latest = JSON.parse(read('latest.json'));
const all = JSON.parse(read('releases.json')).filter(official);
const tag = latest.tag_name;
const name = 'VPace-Setup-' + tag.slice(1) + '.exe';
const asset = latest.assets.find(a => a.name === name && a.state === 'uploaded' && a.size > 0);
if (!official(latest) || !asset || !['latest.json', 'latest.json.sig'].every(f => latest.assets.some(a => a.name === f && a.state === 'uploaded'))) {
  throw Error('Incomplete release');
}

let sha256 = '';
if (existsSync('release-manifest.json')) {
  try {
    sha256 = String(JSON.parse(read('release-manifest.json')).sha256 || '').trim();
  } catch (_) {}
}

const base = 'https://github.com/SEVEN-XIAOEN/VPace-Releases/releases';
const directUrl = base + '/download/' + tag + '/' + name;

const log = [latest, ...all.filter(r => r.tag_name !== tag)].slice(0, 3).map(r => {
  const title = r.name.replace(/^VPace [\d.]+\s*·\s*/, '');
  const notes = (r.body || '').split('\n').filter(l => l.startsWith('- ')).slice(0, 2).map(l => l.slice(2).replace(/[*`]/g, '')).join(' ');
  return '<article class="log"><div><b>' + r.tag_name + '</b><small>' + escape(r.published_at.slice(0, 10)) + '</small></div><div><h3>' + escape(title) + '</h3><p>' + escape(notes || '查看完整更新说明和下载附件。') + '</p><a href="' + base + '/tag/' + r.tag_name + '">查看发行说明 ↗</a></div></article>';
}).join('\n');

const path = 'docs/index.html';
let html = read(path)
  .replaceAll('href="' + base + '/latest"', 'href="' + directUrl + '"')
  .replace('href="' + base + '" id="releasePageLink"', 'href="' + base + '/tag/' + tag + '" id="releasePageLink"')
  .replace('>最新正式版<', '>' + tag + ' · ' + (asset.size / 1048576).toFixed(1) + ' MB<')
  .replace(/<div id="releases">.*?<\/div>/s, () => '<div id="releases">' + log + '</div>');

if (sha256) {
  html = html
    .replace('<code id="shaValue">见 GitHub Release 发行页 latest.json</code>', '<code id="shaValue">' + escape(sha256) + '</code>')
    .replace('href="https://www.virustotal.com/gui/home/search" id="vtLink"', 'href="https://www.virustotal.com/gui/file/' + escape(sha256) + '" id="vtLink"');
}

if (!html.includes(directUrl) || !html.includes('class="log"')) {
  throw Error('Missing HTML anchors');
}
writeFileSync(path, html);
console.log('Site prepared for', tag, asset.size, sha256 ? ('sha256=' + sha256.slice(0, 12)) : 'no-sha');
