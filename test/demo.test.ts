import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { READABLE_BARCODE_FORMATS } from 'zxing-wasm/reader';
import NanoScan from '../docs/nano-scan.js';

it('switches camera formats without restarting and keeps equal text from different formats', async () => {
  document.body.innerHTML = readFileSync('docs/index.html', 'utf8');
  const start = vi.spyOn(NanoScan.prototype, 'startScan').mockResolvedValue(undefined);
  await import('../docs/main.js');

  const select = document.querySelector<HTMLSelectElement>('#format-select')!;
  const label = document.querySelector('#result-format')!;
  const history = document.querySelector('#history-container')!;
  const choose = (value: string) => {
    select.value = value;
    select.dispatchEvent(new Event('change'));
  };

  expect(select.value).toBe('');
  expect(Array.from(select.options, (option) => option.value)).toEqual(expect.arrayContaining(READABLE_BARCODE_FORMATS));
  document.querySelector<HTMLButtonElement>('#scan-btn')!.click();
  await start.mock.results[0].value;
  const scanner = start.mock.instances[0];
  expect(scanner.options.zxingOptions.formats).toEqual([]);
  scanner.onScan('123456', 'QRCode');
  expect(label.textContent).toBe('QR Code');

  choose('AllLinear');
  expect(label.textContent).toBe('');
  expect(scanner.options.zxingOptions.formats).toEqual(['AllLinear']);
  scanner.onScan('123456', 'Code128');
  expect(label.textContent).toBe('Code 128');
  expect(history.querySelectorAll('li')).toHaveLength(2);

  choose('EAN13');
  expect(scanner.options.zxingOptions.formats).toEqual(['EAN13']);
  choose('');
  expect(scanner.options.zxingOptions.formats).toEqual([]);
  expect(start).toHaveBeenCalledTimes(1);
  history.querySelector<HTMLElement>('li:last-child')!.click();
  expect(label.textContent).toBe('QR Code');
});
