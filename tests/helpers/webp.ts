import assert from 'node:assert/strict';

export function assertTransparentWebpIcons(
  images: string[],
  count: number,
): void {
  assert.equal(images.length, count);
  assert.equal(new Set(images).size, count);
  const prefix = 'data:image/webp;base64,';
  for (const url of images) {
    assert.ok(url.startsWith(prefix));
    const bytes = Buffer.from(url.slice(prefix.length), 'base64');
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X');
    // VP8X 头的透明通道标志和两组 24 位画布尺寸（存储值为实际尺寸减一）。
    assert.ok(bytes[20] & 0x10);
    assert.equal(bytes.readUIntLE(24, 3) + 1, 48);
    assert.equal(bytes.readUIntLE(27, 3) + 1, 48);
  }
}
