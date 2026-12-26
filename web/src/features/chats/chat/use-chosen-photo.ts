import { useEffect, useState } from 'react';
import { openPhoto, type PhotoProblem } from '@/shared/lib/photo-file';

export type ChosenPhoto = {
  file: File;
  preview: string;
  // of the message it will become: sent again, it makes no second one (009-AC26)
  requestId: string;
  // once the server has the file
  id?: string;
};

// The photo chosen for the next message, or why the chosen file does not suit.
export function useChosenPhoto() {
  const [photo, setPhoto] = useState<ChosenPhoto>();
  const [refused, setRefused] = useState<{ file: string; reason: PhotoProblem }>();
  const [reading, setReading] = useState(false);

  const preview = photo?.preview;
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const choose = async (file: File) => {
    setRefused(undefined);
    setReading(true);
    const opened = await openPhoto(file);
    setReading(false);
    if (typeof opened === 'string') setRefused({ file: file.name, reason: opened });
    else setPhoto({ file, preview: opened.preview, requestId: crypto.randomUUID() });
  };

  // the server did not take the file
  const refuse = ({ file }: ChosenPhoto, reason: PhotoProblem) => {
    setPhoto(undefined);
    setRefused({ file: file.name, reason });
  };

  return { photo, setPhoto, refused, refuse, reading, choose };
}
