// Reads video lengths through YouTube's official player, in the browser already on the machine. Nothing to install.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
const BROWSERS = [process.env.CHROME_BIN, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const page = ids => `<!doctype html><div id=p></div><script>
const ids=${JSON.stringify(ids)},out={};let pl;const nap=ms=>new Promise(r=>setTimeout(r,ms));
window.onYouTubeIframeAPIReady=()=>{pl=new YT.Player('p',{videoId:ids[0],events:{onReady:async()=>{for(const id of ids){pl.cueVideoById(id);out[id]=0;for(let i=0;i<24;i++){await nap(250);const d=pl.getVideoData&&pl.getVideoData();if(d&&d.video_id===id&&pl.getDuration()>0){out[id]=pl.getDuration();break}}}fetch('/done',{method:'POST',body:JSON.stringify(out)})}}})}
</script><script src="https://www.youtube.com/iframe_api"></script>`;
export async function lengths(ids) {
  ids = ids.filter(i => /^[\w-]{11}$/.test(i)); const exe = BROWSERS.find(b => b && fs.existsSync(b)); if (!ids.length) return {}; if (!exe) throw Error('No browser to read lengths with');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'len-')); let kid, srv;
  try {
    return await new Promise((ok, no) => {
      srv = http.createServer((q, r) => { if (q.method === 'POST') { let b = ''; q.on('data', c => b += c).on('end', () => { r.end(); try { ok(JSON.parse(b)); } catch (e) { no(e); } }); } else { r.setHeader('content-type', 'text/html'); r.end(page(ids)); } });
      srv.listen(0, '127.0.0.1', () => { kid = spawn(exe, ['--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--user-data-dir=' + dir, `http://localhost:${srv.address().port}/`], { stdio: 'ignore' }); kid.on('error', no); });
      setTimeout(() => no(Error('The player took too long')), 20000 + ids.length * 7000).unref();
    });
  } finally { srv?.close(); srv?.closeAllConnections?.(); kid?.kill(); await new Promise(r => setTimeout(r, 800)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* the browser still holds it; the system clears it later */ } }
}
