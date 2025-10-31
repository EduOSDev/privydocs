/**
 * src/utils/exporter.js
 *
 * Helpers to export text client-side:
 * - exportPDF(title, text): exports a PDF using jsPDF if available; otherwise fallback to .txt
 * - exportDOCX(title, text): exports a .docx using docx.js if available; otherwise fallback to .txt
 *
 * NOTE: To enable full PDF & DOCX exports, include these CDN scripts in your index.html:
 *
 * <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
 * <script src="https://cdnjs.cloudflare.com/ajax/libs/docx/7.1.0/docx.umd.js"></script>
 *
 * Both libraries can be packaged locally for the final product, but CDN is easiest for hackathon/demo.
 */

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Export as PDF using jsPDF if available.
 * If not available, fallback to a .txt file.
 */
export async function exportPDF(title = "document", text = "") {
  // Prefer jsPDF (umd) available as window.jspdf (umd exposes jspdf.jsPDF)
  try {
    if (window.jspdf && window.jspdf.jsPDF) {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const margin = 40;
      const pageWidth = doc.internal.pageSize.getWidth();
      const usableWidth = pageWidth - margin * 2;
      const lineHeight = 14;

      // Split text into lines manually to avoid overflow
      const lines = doc.splitTextToSize(text, usableWidth);
      let cursorY = margin;

      for (let i = 0; i < lines.length; i++) {
        // Add new page if beyond bottom margin
        if (cursorY + lineHeight > doc.internal.pageSize.getHeight() - margin) {
          doc.addPage();
          cursorY = margin;
        }
        doc.text(lines[i], margin, cursorY);
        cursorY += lineHeight;
      }

      const filename = `${title.replace(/\s+/g, "_")}.pdf`;
      doc.save(filename);
      return;
    } else {
      // Fallback: download as text file
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      downloadBlob(blob, `${title.replace(/\s+/g, "_")}.txt`);
      return;
    }
  } catch (err) {
    console.error("PDF export failed:", err);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, `${title.replace(/\s+/g, "_")}.txt`);
  }
}

/**
 * Export as DOCX using docx.js if available.
 * If not available, fallback to a .txt file.
 */
export async function exportDOCX(title = "document", text = "") {
  try {
    // docx UMD exposes 'docx' on window (docx.Document, docx.Packer, docx.Paragraph, docx.TextRun)
    if (window.docx && window.docx.Packer) {
      const { Document, Packer, Paragraph, TextRun } = window.docx;

      // Create simple doc with paragraphs broken by double newlines
      const doc = new Document();
      const paragraphs = text.split(/\n\n+/).map((p) => new Paragraph({ children: [new TextRun(p)] }));
      doc.addSection({ properties: {}, children: paragraphs });

      const blob = await Packer.toBlob(doc);
      downloadBlob(blob, `${title.replace(/\s+/g, "_")}.docx`);
      return;
    } else {
      // Fallback: download as text file
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      downloadBlob(blob, `${title.replace(/\s+/g, "_")}.txt`);
      return;
    }
  } catch (err) {
    console.error("DOCX export failed:", err);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, `${title.replace(/\s+/g, "_")}.txt`);
  }
}
