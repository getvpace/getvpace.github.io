import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash, createPublicKey, verify} from 'node:crypto';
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

// Publish only the exact signed bytes from the same release as the download.
const raw = readFileSync('signed/latest.json');
const sig = readFileSync('signed/latest.json.sig');
const publicKey = createPublicKey({
  format: 'der', type: 'spki',
  key: Buffer.from('302a300506032b6570032100' +
    'cfc5dea9040281c4e8040b7cd4568e65cb7d3a7063fc4ff79bae906cc842d9b7', 'hex'),
});
if (raw.length > 16384 || sig.length !== 64 || !verify(null, raw, publicKey, sig)) {
  throw Error('Invalid VPace release signature');
}
const manifest = JSON.parse(raw.toString('utf8'));
const sha256 = manifest.sha256;
if (manifest.product !== 'VPace-win64' || 'v' + manifest.version !== tag ||
    manifest.size !== asset.size || !/^[a-f0-9]{64}$/.test(sha256) ||
    asset.digest !== 'sha256:' + sha256) {
  throw Error('Signed metadata does not match the release installer');
}
// Fixed 64-byte signature followed by the unmodified UTF-8 manifest.
writeFileSync('docs/stable.bin', Buffer.concat([sig, raw]));

const base = 'https://github.com/SEVEN-XIAOEN/VPace-Releases/releases';
const directUrl = base + '/download/' + tag + '/' + name;
const giteeBase = 'https://gitee.com/seven-xiaoen/vpace-releases/releases';
// Anonymous GETs, fixed release names and HTTPS-only Gitee redirects.
// Stream the installer into SHA-256 without executing or retaining it.
async function matchesMirror(file, size, digest) {
  let url = new URL(giteeBase + '/download/' + tag + '/' + file);
  const signal = AbortSignal.timeout(120000);
  for (let hop = 0; hop <= 4; hop++) {
    if (url.protocol !== 'https:' || !['gitee.com', 'foruda.gitee.com'].includes(url.host) ||
        url.username || url.password) return false;
    const response = await fetch(url, {redirect: 'manual', signal, headers: {'user-agent': 'VPace/website'}});
    if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.has('location')) {
      await response.body?.cancel();
      url = new URL(response.headers.get('location'), url);
      continue;
    }
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      return false;
    }
    let count = 0;
    const hash = createHash('sha256');
    for await (const chunk of response.body) {
      count += chunk.length;
      if (count > size) return false;
      hash.update(chunk);
    }
    return count === size && hash.digest('hex') === digest;
  }
  return false;
}

let cnUrl = '';
if (existsSync('gitee-latest.json')) {
  try {
    const gitee = JSON.parse(read('gitee-latest.json'));
    const gAssets = Array.isArray(gitee.assets) ? gitee.assets : [];
    const required = [name, 'latest.json', 'latest.json.sig'];
    if (gitee.tag_name === tag && !gitee.prerelease &&
        required.every(f => gAssets.some(a => a && a.name === f))) {
      const same = await Promise.all([['latest.json', raw], ['latest.json.sig', sig]].map(
        ([file, data]) => matchesMirror(file, data.length, createHash('sha256').update(data).digest('hex'))));
      if (same.every(Boolean) && await matchesMirror(name, manifest.size, sha256)) {
        cnUrl = giteeBase + '/download/' + tag + '/' + name;
      }
    }
  } catch (error) {
    console.warn('Gitee verification unavailable:', error.name);
  }
}
const primaryUrl = cnUrl || directUrl;

const log = [latest, ...all.filter(r => r.tag_name !== tag)].slice(0, 3).map(r => {
  const title = r.name.replace(/^VPace [\d.]+\s*·\s*/, '');
  const notes = (r.body || '').split('\n').filter(l => l.startsWith('- ')).slice(0, 2).map(l => l.slice(2).replace(/[*`]/g, '')).join(' ');
  return '<article class="log"><div><b>' + r.tag_name + '</b><small>' + escape(r.published_at.slice(0, 10)) + '</small></div><div><h3>' + escape(title) + '</h3><p>' + escape(notes || '查看完整更新说明和下载附件。') + '</p><a href="' + base + '/tag/' + r.tag_name + '">查看发行说明 ↗</a></div></article>';
}).join('\n');

const path = 'docs/index.html';
const versionText = tag + ' · ' + (asset.size / 1048576).toFixed(1) + ' MB' + (cnUrl ? ' · 国内直链' : '');
let html = read(path)
  .replace('id="githubDownload" href="' + base + '/latest"', 'id="githubDownload" href="' + directUrl + '"')
  .replaceAll('href="' + base + '/latest"', 'href="' + primaryUrl + '"')
  .replace('href="' + base + '" id="releasePageLink"', 'href="' + base + '/tag/' + tag + '" id="releasePageLink"')
  .replace('>最新正式版<', '>' + versionText + '<')
  .replace(/<div id="releases">.*?<\/div>/s, () => '<div id="releases">' + log + '</div>');

if (cnUrl) {
  html = html
    .replace('<span id="altMirror" hidden>', '<span id="altMirror">')
    .replace('href="' + giteeBase + '" id="giteeReleaseLink" target="_blank" rel="noopener" hidden>',
      'href="' + giteeBase + '/tag/' + tag + '" id="giteeReleaseLink" target="_blank" rel="noopener">');
}

if (sha256) {
  html = html
    .replace('<code id="shaValue">见 GitHub Release 发行页 latest.json</code>', '<code id="shaValue">' + escape(sha256) + '</code>')
    .replace('href="https://www.virustotal.com/gui/home/search" id="vtLink"', 'href="https://www.virustotal.com/gui/file/' + escape(sha256) + '" id="vtLink"');
}

if (!html.includes(primaryUrl) || !html.includes('class="log"')) {
  throw Error('Missing HTML anchors');
}
writeFileSync(path, html);
console.log('Site prepared for', tag, asset.size, cnUrl ? 'mirror=gitee' : 'mirror=github-only', 'sha256=' + sha256.slice(0, 12));
