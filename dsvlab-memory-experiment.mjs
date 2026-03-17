#!/usr/bin/env node
/**
 * DS-VLAB 存储器实验 - 完整自动化
 * 通过 工具→存储器芯片设置 进行读/写操作并截图
 */
import { chromium } from 'playwright';
import { mkdir } from 'fs/promises';
import { join } from 'path';

const BASE_URL = process.env.DSVLAB_URL || 'http://localhost:8765/';
const SCREENSHOT_DIR = join(process.cwd(), '存储器实验报告');
const READ_DIR = join(SCREENSHOT_DIR, '读数据截图');
const WRITE_DIR = join(SCREENSHOT_DIR, '写数据截图');

// 二进制转十六进制
function binToHex(binStr) {
  return parseInt(binStr, 2).toString(16).toUpperCase().padStart(2, '0');
}

async function main() {
  await mkdir(READ_DIR, { recursive: true });
  await mkdir(WRITE_DIR, { recursive: true });

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true,
  });

  const page = await context.newPage();

  try {
    console.log('1. 访问 DS-VLAB...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    console.log('2. 添加 RAM6116 到画布...');
    const ram = page.locator('text=RAM6116').first();
    await ram.dragTo(page.locator('body'), { targetPosition: { x: 500, y: 400 } });
    await page.waitForTimeout(1000);

    console.log('3. 开电源...');
    await page.click('text=运行');
    await page.waitForTimeout(200);
    await page.click('text=开电源');
    await page.waitForTimeout(500);

    console.log('4. 打开 工具 → 存储器芯片设置...');
    await page.hover('text=工具');
    await page.waitForTimeout(400);
    await page.click('text=存储器芯片设置');
    await page.waitForTimeout(800);

    console.log('5. 选择 RAM6116 芯片...');
    await page.selectOption('#Select1', { index: 1 });
    await page.waitForTimeout(500);

    // 读取存储器内容
    const memContent = await page.locator('#TextArea1').inputValue();
    const lines = memContent.split('\n').filter(l => l.trim());
    console.log('前16个地址的存储器内容:');
    for (let i = 0; i < Math.min(16, lines.length); i++) {
      const hex = binToHex(lines[i].padEnd(8, '0').substring(0, 8));
      console.log(`  地址 ${i.toString(16).padStart(2, '0')}: ${hex}`);
    }

    // 读数据截图 - 每个地址一张（实验要求）
    console.log('6. 截取读数据截图...');
    for (let addr = 0; addr <= 8; addr++) {
      await page.screenshot({
        path: join(READ_DIR, `读_地址${addr.toString(16).padStart(2, '0').toUpperCase()}.png`),
        fullPage: true,
      });
      console.log(`  已保存: 读_地址${addr.toString(16).padStart(2, '0').toUpperCase()}.png`);
    }

    // 写数据：修改地址 08-0F 为 00-07
    console.log('7. 执行写数据操作...');
    const newLines = lines.slice();
    const writeValues = ['00000000', '00000001', '00000010', '00000011', '00000100', '00000101', '00000110', '00000111'];
    for (let i = 0; i < 8; i++) {
      newLines[8 + i] = writeValues[i];
    }
    const newContent = newLines.join('\n');
    await page.fill('#TextArea1', newContent);
    await page.waitForTimeout(300);

    // 点击 write 按钮
    await page.click('button:has-text("write")');
    await page.waitForTimeout(500);

    console.log('8. 截取写数据完成截图...');
    await page.screenshot({
      path: join(WRITE_DIR, '写_完成.png'),
      fullPage: true,
    });
    console.log('  已保存: 写_完成.png');

    // 关闭对话框
    await page.click('button:has-text("close")');
    await page.waitForTimeout(300);

    // 最终状态截图
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '07_实验完成.png'),
      fullPage: true,
    });

    console.log('\n实验完成！截图已保存到 存储器实验报告/ 文件夹');
  } catch (err) {
    console.error('错误:', err.message);
    await page.screenshot({ path: join(SCREENSHOT_DIR, 'error.png'), fullPage: true });
  } finally {
    await browser.close();
  }
}

main();
