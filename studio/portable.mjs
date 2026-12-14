import fs from 'node:fs'
const template=fs.readFileSync('dist/index.html','utf8')
 .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,href)=>'<style>'+fs.readFileSync('dist/'+href,'utf8')+'</style>')
// Place the embedded model and module after the title so it paints during parsing.
const entry=/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/
const html=template.replace(entry,'').replace('</body>',template.match(entry)[0]+'</body>').replace(entry,(_,src)=>{
 const code=fs.readFileSync('dist/'+src,'utf8').replaceAll('</script','<\\/script')
 const band=fs.readFileSync('public/band.glb').toString('base64')
 return '<script type="application/octet-stream" id="embeddedBand">'+band+'</script>\n<script type="module">'+code+'</script>'
})
if(!html.includes('id="embeddedBand"'))throw new Error('Bundle was not inlined')
const license=fs.readFileSync('node_modules/three/LICENSE','utf8')
const meshLicense=license.replace(/^Copyright .+$/m,'Copyright (C) 2016-2026, by Arseny Kapoulkine (arseny.kapoulkine@gmail.com)')
const audio=fs.readFileSync('public/zoomba.mp3').toString('base64')
fs.writeFileSync('Dayglow.html',html.replace('<div id="recording"></div>','<script type="application/octet-stream" id="master">'+audio+'</script>')+'\n<!-- Three.js\n'+license+'\nmeshoptimizer\n'+meshLicense+' -->\n')
