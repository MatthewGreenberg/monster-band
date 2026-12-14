import {defineConfig} from 'vite'
export default defineConfig({
 base:'./',
 build:{target:'esnext',chunkSizeWarningLimit:2100,rollupOptions:{output:{inlineDynamicImports:true}}}
})
