import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: { folder: 'EE_Components', allowed_formats: ['jpg', 'png', 'jpeg', 'webp'] },
});


export const upload = multer({ storage });  