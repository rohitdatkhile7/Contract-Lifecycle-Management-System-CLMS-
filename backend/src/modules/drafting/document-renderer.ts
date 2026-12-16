import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import PDFDocument from 'pdfkit';
import { interpolateVariablesInText } from '../../utils/variable-resolver';

export interface RenderDocumentInput {
  title: string;
  contractNumber?: string;
  headerText?: string | null;
  footerText?: string | null;
  contentJson: any;
  variables?: Record<string, unknown>;
  clauseSnapshots?: Array<{
    titleSnapshot: string;
    renderedContent: string;
  }>;
}

export function extractPlainTextFromProseMirror(node: any): string {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.text === 'string') return node.text;
  if (!Array.isArray(node.content)) return '';
  const parts = node.content.map((child: any) => extractPlainTextFromProseMirror(child));
  if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem') {
    return parts.join('') + '\n';
  }
  return parts.join('');
}

function getTextRunsForInlineContent(
  content: any[] | undefined,
  variables: Record<string, unknown>
): TextRun[] {
  if (!Array.isArray(content) || content.length === 0) {
    return [new TextRun('')];
  }
  const runs: TextRun[] = [];
  for (const child of content) {
    if (child.type === 'hardBreak') {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }
    if (child.type !== 'text') continue;
    const rawText = interpolateVariablesInText(String(child.text || ''), variables);
    const marks: Array<{ type: string }> = child.marks || [];
    const bold = marks.some((m) => m.type === 'bold');
    const italics = marks.some((m) => m.type === 'italic');
    const underline = marks.some((m) => m.type === 'underline');
    runs.push(
      new TextRun({
        text: rawText,
        bold,
        italics,
        ...(underline ? { underline: { type: UnderlineType.SINGLE } } : {}),
        font: 'Calibri',
        size: 22, // 11pt
      })
    );
  }
  return runs.length > 0 ? runs : [new TextRun('')];
}

function mapAlignment(align?: string) {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function convertNodesToDocxChildren(
  nodes: any[],
  variables: Record<string, unknown>
): Array<Paragraph | Table> {
  const out: Array<Paragraph | Table> = [];

  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;

    switch (node.type) {
      case 'heading': {
        const level = Number(node.attrs?.level || 1);
        const heading =
          level === 1
            ? HeadingLevel.HEADING_1
            : level === 2
              ? HeadingLevel.HEADING_2
              : HeadingLevel.HEADING_3;
        out.push(
          new Paragraph({
            heading,
            alignment: mapAlignment(node.attrs?.textAlign),
            spacing: { before: 240, after: 120 },
            children: getTextRunsForInlineContent(node.content, variables),
          })
        );
        break;
      }

      case 'paragraph': {
        out.push(
          new Paragraph({
            alignment: mapAlignment(node.attrs?.textAlign),
            spacing: { after: 120, line: 276 },
            children: getTextRunsForInlineContent(node.content, variables),
          })
        );
        break;
      }

      case 'bulletList': {
        for (const li of node.content || []) {
          const innerParas = li.content || [];
          for (const p of innerParas) {
            out.push(
              new Paragraph({
                bullet: { level: 0 },
                spacing: { after: 80 },
                children: getTextRunsForInlineContent(p.content, variables),
              })
            );
          }
        }
        break;
      }

      case 'orderedList': {
        for (const li of node.content || []) {
          const innerParas = li.content || [];
          for (const p of innerParas) {
            out.push(
              new Paragraph({
                numbering: { reference: 'clms-numbered-list', level: 0 },
                spacing: { after: 80 },
                children: getTextRunsForInlineContent(p.content, variables),
              })
            );
          }
        }
        break;
      }

      case 'blockquote': {
        for (const p of node.content || []) {
          out.push(
            new Paragraph({
              indent: { left: 480 },
              border: {
                left: { color: '6366F1', size: 12, style: BorderStyle.SINGLE, space: 8 },
              },
              spacing: { after: 120 },
              children: getTextRunsForInlineContent(p.content, variables),
            })
          );
        }
        break;
      }

      case 'horizontalRule':
      case 'pageBreak': {
        out.push(new Paragraph({ children: [new PageBreak()] }));
        break;
      }

      case 'table': {
        const rows = (node.content || []).map((tr: any, rowIdx: number) => {
          const cells = (tr.content || []).map((cell: any) => {
            const isHeader = cell.type === 'tableHeader' || rowIdx === 0;
            const cellParagraphs = (cell.content || []).map(
              (p: any) =>
                new Paragraph({
                  spacing: { after: 40 },
                  children: getTextRunsForInlineContent(p.content, variables).map((run) =>
                    isHeader ? new TextRun({ ...run, bold: true } as any) : run
                  ),
                })
            );
            return new TableCell({
              shading: isHeader
                ? { type: ShadingType.SOLID, color: 'EEF2FF', fill: 'EEF2FF' }
                : undefined,
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              children: cellParagraphs.length > 0 ? cellParagraphs : [new Paragraph('')],
            });
          });
          return new TableRow({ children: cells });
        });

        if (rows.length > 0) {
          out.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows,
            })
          );
          out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
        }
        break;
      }

      default: {
        if (Array.isArray(node.content)) {
          out.push(...convertNodesToDocxChildren(node.content, variables));
        }
        break;
      }
    }
  }

  return out;
}

export async function renderDocxBuffer(input: RenderDocumentInput): Promise<Buffer> {
  const vars = input.variables || {};
  const docNodes = Array.isArray(input.contentJson?.content) ? input.contentJson.content : [];
  const bodyChildren = convertNodesToDocxChildren(docNodes, vars);

  if (input.clauseSnapshots && input.clauseSnapshots.length > 0) {
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 160 },
        children: [new TextRun({ text: 'Attached Standard & Negotiated Clauses', bold: true })],
      })
    );
    input.clauseSnapshots.forEach((cl, idx) => {
      bodyChildren.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 80 },
          children: [new TextRun({ text: `${idx + 1}. ${cl.titleSnapshot}`, bold: true })],
        })
      );
      const text = interpolateVariablesInText(cl.renderedContent, vars);
      for (const line of text.split('\n')) {
        if (line.trim()) {
          bodyChildren.push(
            new Paragraph({
              spacing: { after: 100 },
              children: [new TextRun({ text: line, font: 'Calibri', size: 22 })],
            })
          );
        }
      }
    });
  }

  const headerLabel = interpolateVariablesInText(
    input.headerText || `${input.title}${input.contractNumber ? ` (${input.contractNumber})` : ''}`,
    vars
  );
  const footerLabel = interpolateVariablesInText(
    input.footerText || 'Confidential — Generated by Enterprise CLMS',
    vars
  );

  const doc = new Document({
    numbering: {
      config: [
        {
          reference: 'clms-numbered-list',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.LEFT,
            },
          ],
        },
      ],
    },
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: headerLabel, size: 18, color: '64748B', font: 'Calibri' }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `${footerLabel}   |   Page `,
                    size: 18,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' }),
                  new TextRun({ text: ' of ', size: 18, color: '64748B' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children: bodyChildren.length > 0 ? bodyChildren : [new Paragraph('')],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export async function renderPdfBuffer(input: RenderDocumentInput): Promise<Buffer> {
  const vars = input.variables || {};
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'LETTER',
      margins: { top: 68, bottom: 68, left: 60, right: 60 },
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const renderInlineText = (content: any[] | undefined): string => {
      if (!Array.isArray(content)) return '';
      return content
        .map((c) => (c.type === 'hardBreak' ? '\n' : interpolateVariablesInText(String(c.text || ''), vars)))
        .join('');
    };

    const renderNodes = (nodes: any[]) => {
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        switch (node.type) {
          case 'heading': {
            const level = Number(node.attrs?.level || 1);
            const size = level === 1 ? 18 : level === 2 ? 14 : 12;
            doc.moveDown(0.5);
            doc.font('Helvetica-Bold').fontSize(size).fillColor('#0F172A');
            doc.text(renderInlineText(node.content), {
              align: (node.attrs?.textAlign as any) || 'left',
            });
            doc.moveDown(0.25);
            break;
          }
          case 'paragraph': {
            const text = renderInlineText(node.content);
            const hasBold = (node.content || []).some((c: any) =>
              (c.marks || []).some((m: any) => m.type === 'bold')
            );
            doc
              .font(hasBold ? 'Helvetica-Bold' : 'Helvetica')
              .fontSize(10.5)
              .fillColor('#1E293B');
            doc.text(text || ' ', {
              align: (node.attrs?.textAlign as any) || 'left',
              lineGap: 3,
            });
            doc.moveDown(0.35);
            break;
          }
          case 'bulletList':
          case 'orderedList': {
            (node.content || []).forEach((li: any, idx: number) => {
              const prefix = node.type === 'orderedList' ? `${idx + 1}. ` : '• ';
              const text = (li.content || []).map((p: any) => renderInlineText(p.content)).join(' ');
              doc.font('Helvetica').fontSize(10.5).fillColor('#1E293B');
              doc.text(`${prefix}${text}`, { indent: 16, lineGap: 2 });
              doc.moveDown(0.2);
            });
            doc.moveDown(0.2);
            break;
          }
          case 'blockquote': {
            const text = (node.content || []).map((p: any) => renderInlineText(p.content)).join('\n');
            doc.font('Helvetica-Oblique').fontSize(10.5).fillColor('#475569');
            doc.text(text, { indent: 20, lineGap: 3 });
            doc.moveDown(0.35);
            break;
          }
          case 'horizontalRule':
          case 'pageBreak': {
            doc.addPage();
            break;
          }
          case 'table': {
            const rows = node.content || [];
            if (rows.length === 0) break;
            const colCount = Math.max(1, ...(rows.map((r: any) => (r.content || []).length)));
            const tableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
            const colWidth = tableWidth / colCount;

            rows.forEach((row: any, rowIdx: number) => {
              const cells = row.content || [];
              const startY = doc.y;
              let maxY = startY + 22;

              if (startY > doc.page.height - doc.page.margins.bottom - 40) {
                doc.addPage();
              }

              const rowTop = doc.y;
              cells.forEach((cell: any, cIdx: number) => {
                const x = doc.page.margins.left + cIdx * colWidth;
                const cellText = (cell.content || [])
                  .map((p: any) => renderInlineText(p.content))
                  .join(' ');
                if (rowIdx === 0 || cell.type === 'tableHeader') {
                  doc.save();
                  doc.rect(x, rowTop, colWidth, 22).fill('#EEF2FF');
                  doc.restore();
                  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1E293B');
                } else {
                  doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
                }
                doc.rect(x, rowTop, colWidth, 22).stroke('#CBD5E1');
                doc.text(cellText, x + 6, rowTop + 6, {
                  width: colWidth - 12,
                  height: 16,
                  ellipsis: true,
                });
                maxY = Math.max(maxY, rowTop + 22);
              });
              doc.y = maxY;
            });
            doc.moveDown(0.5);
            break;
          }
          default:
            if (Array.isArray(node.content)) renderNodes(node.content);
        }
      }
    };

    const docNodes = Array.isArray(input.contentJson?.content) ? input.contentJson.content : [];
    renderNodes(docNodes);

    if (input.clauseSnapshots && input.clauseSnapshots.length > 0) {
      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').fontSize(13).fillColor('#0F172A');
      doc.text('Attached Standard & Negotiated Clauses');
      doc.moveDown(0.4);
      input.clauseSnapshots.forEach((cl, idx) => {
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#1E293B');
        doc.text(`${idx + 1}. ${cl.titleSnapshot}`);
        doc.moveDown(0.15);
        doc.font('Helvetica').fontSize(10).fillColor('#334155');
        doc.text(interpolateVariablesInText(cl.renderedContent, vars), { lineGap: 2 });
        doc.moveDown(0.4);
      });
    }

    // Apply headers and footers across all buffered pages
    const range = doc.bufferedPageRange();
    const headerLabel = interpolateVariablesInText(
      input.headerText || `${input.title}${input.contractNumber ? ` (${input.contractNumber})` : ''}`,
      vars
    );
    const footerLabel = interpolateVariablesInText(
      input.footerText || 'Confidential — Enterprise CLMS',
      vars
    );

    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.font('Helvetica').fontSize(8.5).fillColor('#64748B');
      doc.text(headerLabel, 60, 28, {
        width: doc.page.width - 120,
        align: 'right',
      });
      doc.text(`${footerLabel}   |   Page ${i + 1} of ${range.count}`, 60, doc.page.height - 40, {
        width: doc.page.width - 120,
        align: 'center',
      });
    }

    doc.end();
  });
}
