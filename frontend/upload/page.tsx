
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Notice = {
  id: string;
  title: string;
  deadline: string;
  audience: string;
  action: string;
  summary: string;
};

export default function UploadPage() {
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleUpload() {
    if (!file) {
      setError("Please select a notice first.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10 MB.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      let extractedText = "";

      if (file.type === "application/pdf") {
        const pdfjsLib = await import("pdfjs-dist");

        pdfjsLib.GlobalWorkerOptions.workerSrc =
          `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

        const buffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();

          extractedText +=
            content.items
              .map((item: any) => ("str" in item ? item.str : ""))
              .join(" ") + "\n";
        }
      } else if (file.type.startsWith("text/")) {
        extractedText = await file.text();
      } else {
        throw new Error(
          "PDF and text files are supported for text extraction. Image OCR is not connected yet."
        );
      }

      if (!extractedText.trim()) {
        throw new Error(
          "No readable text found in this file."
        );
      }

      const newNotice: Notice = {
        id: Date.now().toString(),
        title: file.name.replace(/\.[^/.]+$/, ""),
        deadline: "",
        audience: "All Students",
        action: "Review the uploaded notice",
        summary: extractedText.slice(0, 500),
      };

      const existing = localStorage.getItem("noticeai_notices");
      const notices: Notice[] = existing ? JSON.parse(existing) : [];

      localStorage.setItem(
        "noticeai_notices",
        JSON.stringify([newNotice, ...notices])
      );

      setSuccess("Notice uploaded successfully!");
      setFile(null);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while uploading."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => router.push("/")}
          className="mb-8 text-emerald-400 hover:text-emerald-300"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold mb-2">
          Upload College Notice
        </h1>

        <p className="text-gray-400 mb-8">
          Upload a PDF or text notice to extract its content.
        </p>

        <div className="border border-gray-700 rounded-2xl p-8 bg-gray-900">
          <label className="block mb-4 font-medium">
            Select your notice
          </label>

          <input
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setError("");
              setSuccess("");
            }}
            className="block w-full text-sm text-gray-300
              file:mr-4 file:py-2 file:px-4
              file:rounded-lg file:border-0
              file:bg-emerald-500 file:text-black
              file:font-semibold hover:file:bg-emerald-400"
          />

          {file && (
            <p className="mt-4 text-sm text-emerald-400">
              Selected: {file.name}
            </p>
          )}

          {error && (
            <p className="mt-4 text-red-400 text-sm">
              {error}
            </p>
          )}

          {success && (
            <p className="mt-4 text-emerald-400 text-sm">
              {success}
            </p>
          )}

          <button
            onClick={handleUpload}
            disabled={loading || !file}
            className="mt-8 w-full rounded-lg bg-emerald-500
              py-3 font-bold text-black
              hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading ? "Processing..." : "Upload Notice"}
          </button>
        </div>

        <p className="text-gray-500 text-sm mt-5">
          Maximum file size: 10 MB.
        </p>
      </div>
    </main>
  );
}
