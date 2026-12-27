import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BookOpen, CheckCircle2, FileText, Sparkles, Upload } from 'lucide-react';
import { api } from '../services/api';
import type { Chapter, DocumentItem, Subject } from '../types';
import { Badge, Card } from '../components/ui';

export const MyLearningPage: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(1);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<number>(1);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentItem | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [generatingPage, setGeneratingPage] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    api.getSubjects().then((s) => {
      setSubjects(s);
      if (s.length) setSelectedSubjectId(s[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSubjectId) return;
    api.getChapters(selectedSubjectId).then((chs) => {
      setChapters(chs);
      if (chs.length) setSelectedChapterId(chs[0].id);
    }).catch(() => {});
  }, [selectedSubjectId]);

  const loadDocs = (chId: number) => {
    api.getDocuments(chId).then(setDocuments).catch(() => {});
  };

  useEffect(() => {
    loadDocs(selectedChapterId);
  }, [selectedChapterId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setMessage(null);
    try {
      const uploaded = await api.uploadDocument(file, docTitle, selectedChapterId);
      setActiveDoc(uploaded);
      loadDocs(selectedChapterId);
      setFile(null);
      setDocTitle('');
      if (uploaded.processing_status === 'failed') {
        setMessage({ type: 'err', text: `PDF extracted with errors: ${uploaded.error_message}` });
      } else {
        setMessage({
          type: 'ok',
          text: `Processed "${uploaded.title}" (${uploaded.page_count} page(s), status: ${uploaded.processing_status}). Select a page below to generate a Telugu lesson.`,
        });
      }
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'PDF upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const inspectDoc = async (docId: number) => {
    try {
      const detail = await api.getDocument(docId);
      setActiveDoc(detail);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load document.' });
    }
  };

  const generateFromPage = async (docId: number, pageNum: number) => {
    setGeneratingPage(pageNum);
    setMessage(null);
    try {
      const lesson = await api.generateLesson({
        chapter_id: selectedChapterId,
        document_id: docId,
        page_number: pageNum,
      });
      setMessage({
        type: 'ok',
        text: `Generated lesson "${lesson.title_en}" (Source: ${lesson.content_source}). Open it in Learn Mode!`,
      });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not generate lesson.' });
    } finally {
      setGeneratingPage(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Learning &amp; PDF Library</h1>
        <p className="text-sm text-slate-600 mt-1">
          Select a subject chapter or upload your own textbook PDF to extract pages, index for RAG tutoring, and generate Telugu lessons.
        </p>
      </div>

      {/* Subject & Chapter Selectors */}
      <div className="grid sm:grid-cols-2 gap-4">
        <Card className="p-4 min-w-0">
          <label className="block text-xs font-medium text-slate-500 mb-1">Subject</label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name_en} ({s.code})
              </option>
            ))}
          </select>
        </Card>
        <Card className="p-4 min-w-0">
          <label className="block text-xs font-medium text-slate-500 mb-1">Chapter</label>
          <select
            value={selectedChapterId}
            onChange={(e) => setSelectedChapterId(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {chapters.length ? (
              chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Ch {c.chapter_number}: {c.title_en}
                </option>
              ))
            ) : (
              <option value={1}>No chapters yet</option>
            )}
          </select>
        </Card>
      </div>

      {/* PDF Upload */}
      <Card className="p-5">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Upload className="h-4 w-4 text-indigo-600" /> Upload Textbook Chapter (PDF)
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Uses PyMuPDF text extraction with graceful Tesseract OCR fallback for scanned pages (max 20 MB).
        </p>
        <form onSubmit={handleUpload} className="mt-4 grid md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Document Title (optional)</label>
            <input
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g., Optics Lecture Notes"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select PDF File</label>
            <input
              type="file"
              accept=".pdf,application/pdf"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={!file || uploading}
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {uploading ? 'Extracting & Indexing...' : 'Upload & Process PDF'}
          </button>
        </form>

        {message && (
          <div
            className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs ${
              message.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {message.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}
      </Card>

      {/* Documents List */}
      <div className="grid lg:grid-cols-5 gap-6">
        <Card className="p-5 lg:col-span-2 space-y-3 min-w-0 overflow-hidden">
          <h2 className="text-base font-bold text-slate-900">Uploaded Documents</h2>
          {documents.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No PDF documents in this chapter yet.</p>
          ) : (
            documents.map((d) => (
              <div
                key={d.id}
                className={`rounded-xl border p-3.5 cursor-pointer transition ${
                  activeDoc?.id === d.id ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-200 hover:bg-slate-50'
                }`}
                onClick={() => inspectDoc(d.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-indigo-600 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{d.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {d.page_count} page(s) · {Math.max(1, Math.round(d.file_size_bytes / 1024))} KB
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={
                      d.processing_status === 'ready'
                        ? 'emerald'
                        : d.processing_status === 'partial'
                          ? 'amber'
                          : 'rose'
                    }
                  >
                    {d.processing_status}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {d.is_demo && <Badge variant="amber">DEMO PDF</Badge>}
                  <Badge variant="slate">{d.approval_status.replace('_', ' ')}</Badge>
                </div>
              </div>
            ))
          )}
        </Card>

        {/* Extracted Pages Preview */}
        <Card className="p-5 lg:col-span-3 space-y-4 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Extracted Pages</h2>
            <Link to={`/learn?chapterId=${selectedChapterId}`} className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" /> Open Learn Mode
            </Link>
          </div>
          {!activeDoc ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Click any document on the left to inspect its extracted page text and generate Telugu lessons.
            </p>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {activeDoc.error_message && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  {activeDoc.error_message}
                </div>
              )}
              {(activeDoc.pages || []).map((p) => (
                <div key={p.page_number} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">Page {p.page_number}</span>
                      <Badge variant="slate">{p.extraction_method}</Badge>
                      <span className="text-xs text-slate-500">{p.word_count} words</span>
                    </div>
                    <button
                      type="button"
                      disabled={!p.extracted_text || generatingPage === p.page_number}
                      onClick={() => generateFromPage(activeDoc.id, p.page_number)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingPage === p.page_number ? 'Generating...' : 'Generate Telugu Lesson'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto bg-slate-50 rounded-lg p-3">
                    {p.extracted_text || p.warning || 'No readable text extracted.'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
