import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import {
  fetchDriveMediaBlobUrl,
  getDriveAccessToken,
  onDriveAuthChanged,
  signInWithGoogleDrive,
} from '../utils/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveImageProps {
  src: string;
  alt: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  storageSource?: 'drive' | 'server' | 'local';
  className?: string;
  onResolvedUrl?: (resolvedUrl: string) => void;
}

export const DriveImage: React.FC<DriveImageProps> = ({
  src,
  alt,
  driveFileId,
  driveWebViewLink,
  storageSource,
  className = '',
  onResolvedUrl,
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>(src);
  const [needsDriveAuth, setNeedsDriveAuth] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [tokenVersion, setTokenVersion] = useState(0);

  useEffect(() => {
    return onDriveAuthChanged(() => {
      setTokenVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (storageSource === 'drive' && driveFileId) {
        const token = getDriveAccessToken();
        if (!token) {
          if (active) setNeedsDriveAuth(true);
          return;
        }
        const blobUrl = await fetchDriveMediaBlobUrl(token, driveFileId);
        if (!active) return;
        if (blobUrl) {
          setNeedsDriveAuth(false);
          setResolvedSrc(blobUrl);
          onResolvedUrl?.(blobUrl);
        } else {
          setNeedsDriveAuth(true);
        }
        return;
      }
      if (active) {
        setNeedsDriveAuth(false);
        setResolvedSrc(src);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [src, driveFileId, storageSource, tokenVersion, onResolvedUrl]);

  if (needsDriveAuth) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 p-2 text-center ${className}`}
        style={{ background: 'var(--card-2)', color: 'var(--muted)' }}
      >
        <ImageIcon size={18} />
        <span className="text-[11px] font-medium">ინახება Google Drive-ში</span>
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <button
            type="button"
            disabled={authBusy}
            onClick={async (e) => {
              e.stopPropagation();
              setAuthBusy(true);
              try {
                await signInWithGoogleDrive();
              } catch {
                // ignore cancelled popup
              } finally {
                setAuthBusy(false);
              }
            }}
            className="ep-btn !py-1 !px-2 text-[10px] min-h-[26px]"
          >
            {authBusy ? 'იხსნება...' : 'ჩვენება'}
          </button>
          {driveWebViewLink && (
            <a
              href={driveWebViewLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] inline-flex items-center gap-0.5 hover:underline"
              style={{ color: 'var(--subj-text)' }}
            >
              <span>Drive</span>
              <ExternalLink size={10} />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
};

interface DrivePdfFrameProps {
  url: string;
  title: string;
  driveFileId?: string;
  drivePreviewUrl?: string;
  driveWebViewLink?: string;
  storageSource?: 'drive' | 'server' | 'local';
  isPublicLibrary?: boolean;
  className?: string;
}

export const DrivePdfFrame: React.FC<DrivePdfFrameProps> = ({
  url,
  title,
  driveFileId,
  drivePreviewUrl,
  driveWebViewLink,
  storageSource,
  isPublicLibrary = false,
  className = 'pdf-frame',
}) => {
  const [frameSrc, setFrameSrc] = useState<string>(url);
  const [loading, setLoading] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [tokenVersion, setTokenVersion] = useState(0);

  useEffect(() => {
    return onDriveAuthChanged(() => {
      setTokenVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      // Public Admin Library books shared via Google Drive load directly via Drive preview URL
      if (isPublicLibrary && driveFileId) {
        if (active) {
          setNeedsAuth(false);
          setFrameSrc(drivePreviewUrl || `https://drive.google.com/file/d/${driveFileId}/preview`);
        }
        return;
      }

      if (storageSource === 'drive' && driveFileId) {
        const token = getDriveAccessToken();
        if (!token) {
          if (active) {
            setNeedsAuth(true);
            setLoading(false);
          }
          return;
        }
        setLoading(true);
        const blobUrl = await fetchDriveMediaBlobUrl(token, driveFileId);
        if (!active) return;
        setLoading(false);
        if (blobUrl) {
          setNeedsAuth(false);
          setFrameSrc(blobUrl);
        } else if (drivePreviewUrl) {
          setNeedsAuth(false);
          setFrameSrc(drivePreviewUrl);
        } else {
          setNeedsAuth(true);
        }
        return;
      }

      if (active) {
        setNeedsAuth(false);
        setFrameSrc(url);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [url, driveFileId, drivePreviewUrl, storageSource, isPublicLibrary, tokenVersion]);

  if (loading) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-2 text-xs`}
        style={{ color: 'var(--muted)' }}
      >
        <FileText size={24} />
        <span>იტვირთება Google Drive-იდან…</span>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-3 p-6 text-center`}
        style={{ color: 'var(--muted)' }}
      >
        <FileText size={28} style={{ color: 'var(--subj-accent)' }} />
        <div className="space-y-1 max-w-sm">
          <div className="text-sm font-bold" style={{ color: 'var(--text)' }}>
            ფაილი ინახება თქვენს Google Drive-ში
          </div>
          <div className="text-xs">
            ფაილის სანახავად გაიარეთ ავტორიზაცია Google Drive-ით ან გახსენით Drive-ში.
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <GoogleSignInButton
            loading={authBusy}
            label="Google Drive-ში შესვლა"
            onClick={async () => {
              setAuthBusy(true);
              try {
                await signInWithGoogleDrive();
              } catch {
                // user cancelled
              } finally {
                setAuthBusy(false);
              }
            }}
          />
          {driveWebViewLink && (
            <a
              href={driveWebViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="ep-btn !py-2 !px-3.5 text-xs no-underline inline-flex items-center gap-1.5"
            >
              <ExternalLink size={13} />
              <span>Drive-ში გახსნა</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  return <iframe src={frameSrc || undefined} className={className} title={title} />;
};
