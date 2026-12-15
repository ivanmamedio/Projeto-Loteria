#!/usr/bin/env node
/**
 * Gerar ícones PWA (192x192 e 512x512 maskable) a partir do og-image.png
 * Uso: npx tsx scripts/generate-pwa-icons.ts
 */
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

async function generatePwaIcons() {
  const sourcePath = join(process.cwd(), 'public', 'og-image.png');
  const assetsDir = join(process.cwd(), 'public', 'assets');
  
  if (!existsSync(sourcePath)) {
    console.error(`❌ Arquivo fonte não encontrado: ${sourcePath}`);
    process.exit(1);
  }

  if (!existsSync(assetsDir)) {
    mkdirSync(assetsDir, { recursive: true });
    console.log(`📁 Diretório criado: ${assetsDir}`);
  }

  try {
    // Carregar imagem fonte
    const image = sharp(sourcePath);
    const metadata = await image.metadata();
    console.log(`📸 Imagem fonte: ${metadata.width}x${metadata.height}`);

    // Gerar ícone 192x192 (maskable)
    await image
      .clone()
      .resize(192, 192, {
        fit: 'contain',
        background: { r: 247, g: 253, b: 247, alpha: 1 }, // #f7fdf7 - background_color do manifest
      })
      .png()
      .toFile(join(assetsDir, 'icon-192.png'));
    console.log('✅ icon-192.png gerado (maskable)');

    // Gerar ícone 512x512 (maskable)
    await image
      .clone()
      .resize(512, 512, {
        fit: 'contain',
        background: { r: 247, g: 253, b: 247, alpha: 1 },
      })
      .png()
      .toFile(join(assetsDir, 'icon-512.png'));
    console.log('✅ icon-512.png gerado (maskable)');

    // Verificar arquivos gerados
    const stats192 = await sharp(join(assetsDir, 'icon-192.png')).metadata();
    const stats512 = await sharp(join(assetsDir, 'icon-512.png')).metadata();
    console.log(`\n📊 Verificação:`);
    console.log(`  icon-192.png: ${stats192.width}x${stats192.height}`);
    console.log(`  icon-512.png: ${stats512.width}x${stats512.height}`);

    console.log('\n✅ Ícones PWA gerados com sucesso!');
    console.log('📋 Próximos passos:');
    console.log('  1. Rodar `npm run build` para gerar o Service Worker');
    console.log('  2. Verificar se os ícones aparecem no dist/assets/');

  } catch (error) {
    console.error('❌ Erro ao gerar ícones:', error);
    process.exit(1);
  }
}

generatePwaIcons();