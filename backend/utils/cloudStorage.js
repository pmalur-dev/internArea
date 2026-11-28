const { v2: cloudinary } = require('cloudinary');

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Upload an in-memory PDF buffer to Cloudinary as a raw asset.
 * Returns { secureUrl, publicId }.
 */
function uploadPdfBuffer(buffer, publicId) {
  if (!isCloudinaryConfigured()) {
    return Promise.reject(new Error('Cloudinary environment variables are not configured.'));
  }
  configureCloudinary();

  return new Promise((resolve, reject) => {
    const cleanPublicId = publicId.endsWith('.pdf') ? publicId : `${publicId}.pdf`;
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'raw',
        folder: 'internarea/resumes',
        public_id: cleanPublicId,
        overwrite: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    uploadStream.end(buffer);
  });
}

module.exports = {
  isCloudinaryConfigured,
  uploadPdfBuffer,
};
