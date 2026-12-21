const zlib = require('zlib');
const { extractDocxText, extractDocumentText, DOCX_MIME } = require('./documentExtractor');

/**
 * Build a minimal valid ZIP buffer containing a single entry (store or deflate).
 */
const buildMinimalZip = (fileName: string, contentBuffer: Buffer) => {
  const nameBuf = Buffer.from(fileName, 'utf8');
  const compressed = zlib.deflateRawSync(contentBuffer);

  const header = Buffer.alloc(30 + nameBuf.length);
  header.writeUInt32LE(0x04034b50, 0); // local file header signature
  header.writeUInt16LE(20, 4); // version needed
  header.writeUInt16LE(0, 6); // flags
  header.writeUInt16LE(8, 8); // deflate
  header.writeUInt16LE(0, 10); // mod time
  header.writeUInt16LE(0, 12); // mod date
  header.writeUInt32LE(0, 14); // crc32 (not checked by inflateRawSync)
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(contentBuffer.length, 22);
  header.writeUInt16LE(nameBuf.length, 26);
  header.writeUInt16LE(0, 28); // extra length
  nameBuf.copy(header, 30);

  return Buffer.concat([header, compressed]);
};

describe('documentExtractor', () => {
  test('extracts paragraph text and decodes XML entities from a valid DOCX buffer', async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:r><w:t>Jane Doe &amp; Associates</w:t></w:r></w:p>
          <w:p><w:r><w:t>Senior Node.js &lt;Backend&gt; Engineer</w:t></w:r></w:p>
        </w:body>
      </w:document>`;
    const docxBuffer = buildMinimalZip('word/document.xml', Buffer.from(xml, 'utf8'));

    const text = await extractDocumentText(docxBuffer, DOCX_MIME);
    expect(text).toContain('Jane Doe & Associates');
    expect(text).toContain('Senior Node.js <Backend> Engineer');
  });

  test('throws descriptive error when DOCX archive is missing word/document.xml', () => {
    const zipWithoutDoc = buildMinimalZip('word/styles.xml', Buffer.from('<styles/>', 'utf8'));
    expect(() => extractDocxText(zipWithoutDoc)).toThrow(/word\/document\.xml/i);
  });

  test('rejects legacy .doc binary format with clear guidance', async () => {
    await expect(extractDocumentText(Buffer.from('dummy'), 'application/msword')).rejects.toThrow(/PDF or DOCX/i);
  });
});
