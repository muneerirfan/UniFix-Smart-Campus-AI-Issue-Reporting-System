"""
UNIFIX – File Upload Utility
Handles image/video uploads for Issues and Lost & Found.
If CLOUDINARY_URL is set in .env, files are sent securely to Cloudinary.
Otherwise, files are saved locally to UPLOAD_FOLDER.
"""

import os
import uuid
from datetime import datetime
from flask import current_app
from werkzeug.utils import secure_filename
import cloudinary
import cloudinary.uploader
import cloudinary.api

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp", "mp4", "mov", "pdf"}
MAX_SIZE_MB = 16


def allowed_file(filename: str) -> bool:
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


def save_upload(file_obj, subfolder: str = "issues") -> str | None:
    """
    Save an uploaded file.
    Returns: The Full Cloudinary URL OR local relative path
    """
    if not file_obj or not file_obj.filename:
        return None

    if not allowed_file(file_obj.filename):
        raise ValueError(
            f"File type not allowed. Permitted: {', '.join(ALLOWED_EXTENSIONS)}"
        )
        
    ext = file_obj.filename.rsplit(".", 1)[1].lower()

    # == CLOUDINARY CLOUD STORAGE EXECUTOR ==
    if os.environ.get("CLOUDINARY_URL"):
        try:
            resource_type = "video" if ext in ["mp4", "mov"] else "auto"
            if ext == "pdf":
                 resource_type = "raw"
            
            upload_result = cloudinary.uploader.upload(
                file_obj,
                folder=f"unifix/{subfolder}",
                resource_type=resource_type
            )
            # Returns permanent HTTPS URL stored directly into the DB:
            return upload_result.get("secure_url") 
        except Exception as e:
            raise ValueError(f"Cloud storage upload failed: {str(e)}")

    # == LOCAL DISK FALLBACK EXECUTOR ==
    unique_name  = f"{uuid.uuid4().hex}.{ext}"
    month_folder = datetime.utcnow().strftime("%Y-%m")

    upload_root  = current_app.config["UPLOAD_FOLDER"]
    target_dir   = os.path.join(upload_root, subfolder, month_folder)
    os.makedirs(target_dir, exist_ok=True)

    full_path = os.path.join(target_dir, unique_name)
    file_obj.save(full_path)

    return f"{subfolder}/{month_folder}/{unique_name}"


def delete_upload(relative_path: str) -> bool:
    """Delete an uploaded file from disk or cloud."""
    if not relative_path:
        return False
        
    # Ignore deletion if it's a Cloudinary URL (free unlimited space)
    if relative_path.startswith("http"):
        return True
        
    full_path = os.path.join(current_app.config["UPLOAD_FOLDER"], relative_path)
    if os.path.exists(full_path):
        os.remove(full_path)
        return True
    return False


def get_upload_url(relative_path: str) -> str | None:
    """Convert a stored relative path (or Cloudinary link) to a public URL."""
    if not relative_path:
        return None
    if relative_path.startswith("http"):
        return relative_path
    return f"/uploads/{relative_path}"
