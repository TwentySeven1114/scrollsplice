// Local encoders for a stored ZIP and a raster PDF. Exported pages contain only flattened pixels.
const Files = (() => {
  const ascii = (s) => new TextEncoder().encode(s);
  const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
    let n = i;
    for (let j = 0; j < 8; j++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc32(bytes) {
    let n = 0xffffffff;
    for (const x of bytes) n = crcTable[(n ^ x) & 255] ^ (n >>> 8);
    return (n ^ 0xffffffff) >>> 0;
  }
  function zip(pages) {
    const parts = [],
      central = [];
    let off = 0,
      size = 0;
    pages.forEach(({ data }, i) => {
      const name = ascii('scroll-' + String(i + 1).padStart(3, '0') + '.png');
      const sum = crc32(data),
        header = new Uint8Array(30),
        a = new DataView(header.buffer);
      a.setUint32(0, 0x04034b50, true);
      a.setUint16(4, 20, true);
      a.setUint16(12, 33, true);
      a.setUint32(14, sum, true);
      a.setUint32(18, data.length, true);
      a.setUint32(22, data.length, true);
      a.setUint16(26, name.length, true);
      parts.push(header, name, data);
      const line = new Uint8Array(46),
        d = new DataView(line.buffer);
      d.setUint32(0, 0x02014b50, true);
      d.setUint16(4, 20, true);
      line.set(header.subarray(4), 6);
      d.setUint32(42, off, true);
      central.push(line, name);
      size += 46 + name.length;
      off += header.length + name.length + data.length;
    });
    const end = new Uint8Array(22),
      e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, pages.length, true);
    e.setUint16(10, pages.length, true);
    e.setUint32(12, size, true);
    e.setUint32(16, off, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }
  function pdf(pages) {
    const parts = [],
      offsets = [0];
    let size = 0;
    const add = (s) => {
      const bytes = typeof s === 'string' ? ascii(s) : s;
      size += bytes.length;
      parts.push(bytes);
    };
    const obj = (i, meta, stream) => {
      offsets[i] = size;
      add(i + ' 0 obj\n<< ' + meta + (stream ? ' /Length ' + stream.length : '') + ' >>\n');
      if (stream) {
        add('stream\n');
        add(stream);
        add('\nendstream\n');
      }
      add('endobj\n');
    };
    add('%PDF-1.4\n%âãÏÓ\n');
    obj(1, '/Type /Catalog /Pages 2 0 R');
    obj(
      2,
      '/Type /Pages /Count ' +
        pages.length +
        ' /Kids [' +
        pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') +
        ']',
    );
    pages.forEach(({ w, h, data }, i) => {
      const id = 3 + i * 3,
        height = +((595 * h) / w).toFixed(3);
      obj(
        id,
        '/Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Img ' +
          (id + 1) +
          ' 0 R >> >> /Contents ' +
          (id + 2) +
          ' 0 R',
      );
      obj(
        id + 1,
        '/Type /XObject /Subtype /Image /Width ' +
          w +
          ' /Height ' +
          h +
          ' /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode',
        data,
      );
      obj(id + 2, '', ascii('q\n595 0 0 ' + height + ' 0 ' + (842 - height).toFixed(3) + ' cm\n/Img Do\nQ'));
    });
    const at = size;
    add('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
    for (const off of offsets.slice(1)) add(String(off).padStart(10, '0') + ' 00000 n \n');
    add('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + at + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }
  return { zip, pdf };
})();
