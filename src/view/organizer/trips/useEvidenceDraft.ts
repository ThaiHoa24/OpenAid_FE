import { useEffect, useState } from "react";
import { uploadService, type UploadedFileResponse } from "@/services/uploadService";

// A local preview is not proof of submission. Only transfer a file on save,
// then reuse its URL if the subsequent delivery request needs to be retried.
export function useEvidenceDraft() {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [uploaded, setUploaded] = useState<UploadedFileResponse>();
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function chooseFile(next?: File) {
    setUploaded(undefined);
    setConfirmed(false);
    setFile(undefined);
    setPreview("");
    setUrl("");
    if (!next) return;
    uploadService.validateImage(next);
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  function reset() {
    chooseFile();
    setCaption("");
  }

  const validUrl = /^https?:\/\/\S+$/i.test(url.trim());
  const ready = !!(file || validUrl) && !!caption.trim() && confirmed;

  async function prepare() {
    if (!ready) throw new Error("Hãy chọn ảnh, nhập chú thích và xác nhận quyền riêng tư.");
    let saved = uploaded;
    if (file && !saved) {
      setUploading(true);
      try {
        saved = await uploadService.uploadFile(file);
        setUploaded(saved);
      } finally {
        setUploading(false);
      }
    }
    return {
      imageUrl: saved?.url ?? url.trim(),
      caption: caption.trim(),
      privacyConfirmed: confirmed,
      mimeType: saved?.mimeType,
      sizeBytes: saved?.sizeBytes,
    };
  }

  return {
    url, changeUrl: (value: string) => { setUrl(value); setConfirmed(false); },
    file, chooseFile, preview: preview || (validUrl ? url.trim() : ""),
    caption, setCaption, confirmed, setConfirmed, ready, uploading, reset, prepare,
  };
}
