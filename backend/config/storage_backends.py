import mimetypes
from django.core.files.storage import Storage
from vercel.blob import sync as blob


class VercelBlobStorage(Storage):
    """Django Storage backend storing uploaded evidence files in Vercel Blob."""

    def _save(self, name, content):
        pathname = name.replace('\\', '/')
        content.seek(0)
        data = content.read()
        content_type, _ = mimetypes.guess_type(pathname)
        uploaded = blob.put_blob(
            pathname,
            data,
            access='public',
            content_type=content_type,
            add_random_suffix=True,
        )
        return uploaded.url

    def exists(self, name):
        return False

    def url(self, name):
        return name

    def delete(self, name):
        if name:
            try:
                blob.delete_blob(name)
            except Exception:
                pass
