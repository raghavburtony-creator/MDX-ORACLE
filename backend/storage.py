"""Private photo storage adapters for farmer reports (Issue #65, D-30).

Local disk is development-only. Production uses OCI Object Storage with an instance
principal. This module never creates a bucket; an administrator must provision it first.
"""
from __future__ import annotations

import os
from pathlib import Path
from uuid import uuid4


CONTENT_TYPES = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}


class PhotoStorage:
    """Small interface so report routes do not depend on a storage vendor."""

    def put(self, content: bytes, content_type: str) -> str:
        raise NotImplementedError

    def get(self, object_name: str) -> tuple[bytes, str]:
        raise NotImplementedError

    def delete(self, object_name: str) -> None:
        raise NotImplementedError


class LocalPhotoStorage(PhotoStorage):
    """Private local files for development and tests."""

    def __init__(self, root: str | Path):
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)
        try:
            self.root.chmod(0o700)
        except OSError:
            pass

    def _path(self, object_name: str) -> Path:
        # Only generated UUID names are accepted; reject traversal and arbitrary paths.
        if Path(object_name).name != object_name or not object_name.endswith((".jpg", ".png", ".webp")):
            raise ValueError("Invalid photo object name.")
        path = (self.root / object_name).resolve()
        if path.parent != self.root:
            raise ValueError("Invalid photo object name.")
        return path

    def put(self, content: bytes, content_type: str) -> str:
        extension = {value[0]: value[1] for value in CONTENT_TYPES.values()}[content_type]
        name = f"{uuid4().hex}{extension}"
        path = self._path(name)
        path.write_bytes(content)
        try:
            path.chmod(0o600)
        except OSError:
            path.unlink(missing_ok=True)
            raise
        return name

    def get(self, object_name: str) -> tuple[bytes, str]:
        path = self._path(object_name)
        content_type = next(value[0] for value in CONTENT_TYPES.values()
                            if path.suffix == value[1])
        return path.read_bytes(), content_type

    def delete(self, object_name: str) -> None:
        self._path(object_name).unlink(missing_ok=True)


class OCIObjectStorage(PhotoStorage):
    """OCI Object Storage using the VM's instance principal, never user API keys."""

    def __init__(self, namespace: str, bucket: str, region: str):
        if not namespace or not bucket or not region:
            raise RuntimeError("OCI report storage is not configured.")
        try:
            import oci
        except ImportError as error:
            raise RuntimeError("OCI SDK is required for report photo storage.") from error
        signer = oci.auth.signers.InstancePrincipalsSecurityTokenSigner()
        self.client = oci.object_storage.ObjectStorageClient(
            config={"region": region}, signer=signer
        )
        self.namespace = namespace
        self.bucket = bucket

    def put(self, content: bytes, content_type: str) -> str:
        extension = {value[0]: value[1] for value in CONTENT_TYPES.values()}[content_type]
        name = f"farmer-reports/{uuid4().hex}{extension}"
        self.client.put_object(self.namespace, self.bucket, name, content,
                               content_type=content_type)
        return name

    def get(self, object_name: str) -> tuple[bytes, str]:
        response = self.client.get_object(self.namespace, self.bucket, object_name)
        try:
            content = response.data.content
            content_type = response.headers.get("content-type", "application/octet-stream")
            if content_type not in {value[0] for value in CONTENT_TYPES.values()}:
                raise ValueError("Stored photo has an unsupported content type.")
            return content, content_type
        finally:
            response.data.close()

    def delete(self, object_name: str) -> None:
        self.client.delete_object(self.namespace, self.bucket, object_name)


def build_storage(app_env: str) -> PhotoStorage:
    """Choose local storage only in development; production must use private OCI storage."""
    if app_env == "development":
        root = os.environ.get(
            "REPORT_LOCAL_DIR",
            str(Path(__file__).resolve().parent / ".private-report-photos"),
        )
        return LocalPhotoStorage(root)
    return OCIObjectStorage(
        os.environ.get("OCI_OBJECT_STORAGE_NAMESPACE", ""),
        os.environ.get("OCI_OBJECT_STORAGE_BUCKET", ""),
        os.environ.get("OCI_REGION", ""),
    )
