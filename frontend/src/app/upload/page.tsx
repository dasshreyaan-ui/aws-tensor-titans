"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Notice = {
  id: string;
  title: string;
  deadline: string | null;
  audience: string;
  action: string;
  summary: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const IMAGE_TYPES = ["image/jpeg", "image/png"];

// POST /process with either { text } or { key }
async function processNotice(body: { text?: string; key?: string }): Promise<Notice> {
  const res = await fetch(`${API_URL}/process`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Could not process the notice.");
  }
  return data.notice as Notice;
}

export default function UploadPage() {
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState<Notice | null>(null);

  function handleFileChange(selectedFile?: File) {
    setError("");
    setSuccess("");
    setProgress(0);
    setResult(null);

    if (!selectedFile) {
      setFile(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "text/plain",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError("Please select a PDF, TXT, JPG or PNG file.");
      setFile(null);
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10 MB.");
      setFile(null);
      return;
    }

    setFile(selectedFile);
  }

  // Image -> presigned URL -> S3 -> Rekognition via /process
  async function processImage(image: File): Promise<Notice> {
    const up = await fetch(`${API_URL}/upload`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ contentType: image.type }),
    });
    if (!up.ok) throw new Error("Could not get an upload link.");
    const { uploadUrl, key } = await up.json();
    setProgress(30);

    const put = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": image.type },
      body: image,
    });
    if (!put.ok) throw new Error("Upload to storage failed.");
    setProgress(60);

    return processNotice({ key });
  }

  async function handleUpload() {
    if (!file) {
      setError("Please select a notice first.");
      return;
    }

    if (!API_URL) {
      setError("API URL is not configured.");
      return;
    }

    setLoading(true);
    setProgress(0);
    setError("");
    setSuccess("");
    setResult(null);

    try {
      let notice: Notice;

      if (IMAGE_TYPES.includes(file.type)) {
        notice = await processImage(file);
      } else {
        let extractedText = "";

        if (file.type === "application/pdf") {
          const pdfjs = await import("pdfjs-dist");

          pdfjs.GlobalWorkerOptions.workerSrc =
            `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

          const pdf = await pdfjs.getDocument({
            data: await file.arrayBuffer(),
          }).promise;

          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();

            extractedText += content.items
              .map((item: any) => ("str" in item ? item.str : ""))
              .join(" ") + "\n";

            setProgress(Math.round((i / pdf.numPages) * 60));
          }
        } else if (file.type === "text/plain") {
          extractedText = await file.text();
          setProgress(60);
        }

        if (!extractedText.trim()) {
          throw new Error(
            "No readable text found. This PDF may be scanned. Please upload a screenshot (JPG or PNG) instead."
          );
        }

        notice = await processNotice({ text: extractedText });
      }

      setProgress(100);
      setResult(notice);
      setSuccess("Notice processed and saved!");
      setFile(null);
    } catch (err) {
      console.error("Upload error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during upload."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white px-6 py-10">
      <div className="max-w-3xl mx-auto">

        <button
          onClick={() => router.push("/")}
          className="mb-8 text-emerald-400 hover:text-emerald-300"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-4xl font-bold mb-3">
          Upload College Notice
        </h1>

        <p className="text-gray-400 mb-8">
          Upload a screenshot, photo, PDF or text notice. Images are read with
          Amazon Rekognition, and the deadline is extracted automatically.
        </p>

        <div className="rounded-2xl border border-gray-700 bg-gray-900 p-8">

          <div className="border-2 border-dashed border-gray-600 rounded-xl p-10 text-center">

            <div className="text-5xl mb-4">📄</div>

            <h2 className="text-xl font-semibold mb-3">
              Select Your Notice
            </h2>

            <p className="text-gray-400 text-sm mb-6">
              PDF, TXT, JPG or PNG (Maximum 10 MB)
            </p>

            <input
              id="notice-file"
              type="file"
              accept=".pdf,.txt,.jpg,.jpeg,.png,application/pdf,text/plain,image/jpeg,image/png"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              className="block w-full text-sm text-gray-300"
            />

            {file && (
              <p className="mt-5 text-emerald-400">
                Selected: {file.name}
              </p>
            )}

          </div>

          {loading && (
            <div className="mt-6">
              <div className="flex justify-between mb-2 text-sm">
                <span>Processing notice...</span>
                <span>{progress}%</span>
              </div>

              <div className="w-full bg-gray-700 rounded-full h-3">
                <div
                  className="bg-emerald-400 h-3 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="mt-5 text-red-400">{error}</p>
          )}

          {success && (
            <p className="mt-5 text-emerald-400">{success}</p>
          )}

          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || loading}
            className="mt-8 w-full rounded-xl bg-emerald-500 py-4 font-bold text-black hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? "Processing..." : "Upload Notice"}
          </button>

        </div>

        {result && (
          <div className="mt-6 rounded-2xl border border-emerald-700 bg-gray-900 p-6">
            <h2 className="text-xl font-bold mb-3">{result.title}</h2>
            <p className="text-sm mb-1">
              <span className="text-gray-400">Deadline: </span>
              {result.deadline || "Not found, please check the notice"}
            </p>
            <p className="text-sm mb-1">
              <span className="text-gray-400">For: </span>
              {result.audience}
            </p>
            <p className="text-sm mb-4">
              <span className="text-gray-400">Action: </span>
              {result.action}
            </p>
            <button
              onClick={() => router.push("/")}
              className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-black hover:bg-emerald-400"
            >
              View on Dashboard
            </button>
          </div>
        )}

        <p className="text-gray-500 text-sm mt-6">
          Notices are saved to Amazon DynamoDB and appear on the dashboard for everyone.
        </p>

      </div>
    </main>
  );
}
