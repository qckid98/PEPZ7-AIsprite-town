import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// ============================================================
// MarkdownRenderer — render balasan agen (Markdown) sebagai HTML.
// Gaya disesuaikan untuk bubble chat yang sempit.
// memo: riwayat chat / kartu task tidak di-parse ulang saat teks lain berubah.
// ============================================================

export const MarkdownRenderer = memo(function MarkdownRenderer({ text }: { text: string }) {
  return (
    <div className="md-chat">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Link terbuka di tab baru
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer" className="underline text-blue-500">
              {children}
            </a>
          ),
          // Kode inline & blok. Blok = ada bahasa ATAU multi-baris (``` tanpa bahasa)
          code: ({ className, children, ...props }) => {
            const isBlock = className?.includes("language-") || String(children).includes("\n");
            return isBlock ? (
              <pre className="bg-gray-800 text-gray-100 rounded-lg p-2 my-1.5 overflow-x-auto text-[10px] leading-relaxed">
                <code {...props}>{children}</code>
              </pre>
            ) : (
              <code className="bg-gray-200 text-pink-700 rounded px-1 py-0.5 text-[10px]" {...props}>
                {children}
              </code>
            );
          },
          // List rapi
          ul: ({ children }) => <ul className="list-disc pl-4 my-1 space-y-0.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-4 my-1 space-y-0.5">{children}</ol>,
          // Paragraf tanpa margin besar
          p: ({ children }) => <p className="my-1 first:mt-0 last:mb-0">{children}</p>,
          // Heading diperkecil
          h1: ({ children }) => <p className="font-bold text-sm mt-2 mb-1">{children}</p>,
          h2: ({ children }) => <p className="font-bold text-[13px] mt-2 mb-1">{children}</p>,
          h3: ({ children }) => <p className="font-bold mt-1.5 mb-0.5">{children}</p>,
          // Blockquote
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-gray-300 pl-2 my-1 text-gray-500 italic">
              {children}
            </blockquote>
          ),
          // Tabel ringkas
          table: ({ children }) => (
            <div className="overflow-x-auto my-1.5">
              <table className="text-[10px] border-collapse">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-gray-300 bg-gray-100 px-1.5 py-0.5 text-left">{children}</th>
          ),
          td: ({ children }) => <td className="border border-gray-300 px-1.5 py-0.5">{children}</td>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
