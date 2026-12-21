const cloudinary = require('cloudinary').v2;

const isCloudinaryConfigured = () => Boolean(
  process.env.CLOUDINARY_CLOUD_NAME
  && process.env.CLOUDINARY_API_KEY
  && process.env.CLOUDINARY_API_SECRET
  && !String(process.env.CLOUDINARY_CLOUD_NAME).startsWith('your_')
  && !String(process.env.CLOUDINARY_API_KEY).startsWith('your_')
  && !String(process.env.CLOUDINARY_API_SECRET).startsWith('your_'),
);

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

module.exports = cloudinary;
module.exports.isCloudinaryConfigured = isCloudinaryConfigured;
