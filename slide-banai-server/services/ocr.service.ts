import * as mammoth from 'mammoth';
import JSZip from 'jszip';
import { extractText, getDocumentProxy } from 'unpdf';
import { ai, AI_MODEL, aiErrorMessage } from '../ai-client';

/** An error whose message is safe and useful to show to the user. */
export class DocumentError extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}

type DocKind = 'pdf' | 'docx' | 'pptx' | 'image' | 'text';

const MIME_KINDS: Record<string, DocKind> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'text',
  'text/markdown': 'text',
};

const EXTENSION_KINDS: Record<string, DocKind> = {
  pdf: 'pdf', docx: 'docx', pptx: 'pptx', txt: 'text', md: 'text',
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image',
};

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
};

/**
 * Service for extracting text from uploaded documents.
 */
export class OcrService {
  /**
   * Extracts text from a document.
   * @param buffer   File contents
   * @param mimetype MIME type reported by the browser
   * @param filename Original file name; its extension is used when the
   *                 browser sends a generic type like application/octet-stream
   */
  async extractTextFromDocument(buffer: Buffer, mimetype: string, filename = ''): Promise<string> {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    const kind: DocKind | undefined =
      MIME_KINDS[mimetype] || (mimetype.startsWith('image/') ? 'image' : undefined) || EXTENSION_KINDS[ext];

    if (!kind) {
      throw new DocumentError(
        `Unsupported file type (${filename || mimetype}). Upload a PDF, Word (.docx), PowerPoint (.pptx), text file or image.`,
        415,
      );
    }

    let text: string;
    switch (kind) {
      case 'pdf': text = await this.extractTextFromPdf(buffer); break;
      case 'docx': text = await this.extractTextFromDocx(buffer); break;
      case 'pptx': text = await this.extractTextFromPptx(buffer); break;
      case 'text': text = buffer.toString('utf8'); break;
      case 'image':
        text = await this.extractTextFromImage(buffer, mimetype.startsWith('image/') ? mimetype : IMAGE_MIME_BY_EXT[ext]);
        break;
    }

    text = text.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) {
      throw new DocumentError(
        kind === 'pdf'
          ? 'No text found in this PDF. If it is a scanned document, upload the pages as images instead.'
          : 'No text found in this file.',
      );
    }
    return text;
  }

  private async extractTextFromPdf(buffer: Buffer): Promise<string> {
    try {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { text } = await extractText(pdf, { mergePages: true });
      return text;
    } catch (error: any) {
      console.error('Error extracting text from PDF:', error);
      if (error?.name === 'PasswordException') {
        throw new DocumentError('This PDF is password-protected. Remove the password and upload it again.');
      }
      throw new DocumentError('Could not read this PDF. It may be damaged.');
    }
  }

  private async extractTextFromDocx(buffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } catch (error) {
      console.error('Error extracting text from DOCX:', error);
      throw new DocumentError('Could not read this Word document. It may be damaged or not a .docx file.');
    }
  }

  /** Text of each slide (ppt/slides/slideN.xml), in slide order. */
  private async extractTextFromPptx(buffer: Buffer): Promise<string> {
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(buffer);
    } catch {
      throw new DocumentError('Could not read this PowerPoint file. It may be damaged or not a .pptx file.');
    }

    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));

    const slides: string[] = [];
    for (const name of slideFiles) {
      const xml = await zip.files[name].async('string');
      // Each <a:p> is a paragraph; its text is split across <a:t> runs.
      const paragraphs = xml.split(/<\/a:p>/).map((p) =>
        [...p.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(''),
      );
      const text = paragraphs.map((p) => p.trim()).filter(Boolean).join('\n');
      if (text) slides.push(`Slide ${slides.length + 1}:\n${text}`);
    }
    return slides.join('\n\n');
  }

  /** Read the text in an image with the configured AI model's vision support. */
  private async extractTextFromImage(buffer: Buffer, mimetype = 'image/png'): Promise<string> {
    try {
      const response = await ai.chat.completions.create({
        model: AI_MODEL,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text:
                  'Transcribe all text in this image exactly, in its original language, keeping line breaks. ' +
                  'If there is a chart, diagram or table, also describe its content briefly. ' +
                  'Reply with only the text, no introduction.',
              },
              { type: 'image_url', image_url: { url: `data:${mimetype};base64,${buffer.toString('base64')}` } },
            ],
          },
        ],
        temperature: 0,
      });
      return response.choices[0].message.content || '';
    } catch (error) {
      console.error('Error reading text from image:', error);
      throw new DocumentError(`Could not read the image: ${aiErrorMessage(error)}`, 502);
    }
  }
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');
}
