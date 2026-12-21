const zlib: typeof import('zlib') = require('zlib');
const { PDFParse } = require('pdf-parse');

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOC_MIME = 'application/msword';

const decodeXmlEntities = (str: string) =>
  String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

/**
 * Extract plain text from a ZIP-based .docx buffer without external zip dependencies.
 * Reads local file headers (PK\x03\x04) and inflates word/document.xml.
 */
const extractDocxText = (buffer: Buffer): string | null => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 30) {
    throw new Error('Invalid DOCX buffer.');
  }

  let offset = 0;
  let documentXml = null;

  while (offset + 30 <= buffer.length) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) {
      break;
    }

    const flags = buffer.readUInt16LE(offset + 6);
    const compressionMethod = buffer.readUInt16LE(offset + 8);
    let compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraFieldLength = buffer.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const dataStart = nameStart + fileNameLength + extraFieldLength;
    if (dataStart > buffer.length) break;

    const fileName = buffer.subarray(nameStart, nameStart + fileNameLength).toString('utf8');

    // Handle data descriptor flag (bit 3) when compressedSize is 0 in local header
    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      const nextHeader = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), dataStart);
      const centralHeader = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), dataStart);
      const endPos = nextHeader !== -1 ? nextHeader : centralHeader !== -1 ? centralHeader : buffer.length;
      compressedSize = Math.max(0, endPos - dataStart);
    }

    const dataEnd = Math.min(buffer.length, dataStart + compressedSize);
    const fileData = buffer.subarray(dataStart, dataEnd);

    if (fileName === 'word/document.xml') {
      if (compressionMethod === 0) {
        documentXml = fileData.toString('utf8');
      } else if (compressionMethod === 8) {
        documentXml = zlib.inflateRawSync(fileData).toString('utf8');
      } else {
        throw new Error(`Unsupported DOCX compression method: ${compressionMethod}`);
      }
      break;
    }

    offset = dataEnd;
  }

  if (!documentXml) {
    throw new Error('DOCX archive does not contain word/document.xml.');
  }

  const text = decodeXmlEntities(
    documentXml
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:tab\/>/g, ' ')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text ? text.slice(0, 8000) : null;
};

const extractPdfText = async (buffer: Buffer): Promise<string | null> => {
  const parser = new PDFParse({ data: buffer });
  try {
    const pdfData = await parser.getText();
    const text = (pdfData.text || '').replace(/\u0000/g, '').trim();
    return text ? text.slice(0, 8000) : null;
  } finally {
    await parser.destroy();
  }
};

const extractDocumentText = async (buffer: Buffer, mimetype: string): Promise<string | null> => {
  if (mimetype === 'application/pdf') {
    return extractPdfText(buffer);
  }
  if (mimetype === DOCX_MIME) {
    return extractDocxText(buffer);
  }
  if (mimetype === DOC_MIME) {
    throw new Error('Legacy .doc binary format is not supported for automatic text extraction; please upload PDF or DOCX.');
  }
  throw new Error('Unsupported document type.');
};

module.exports = {
  extractDocumentText,
  extractPdfText,
  extractDocxText,
  DOCX_MIME,
};
