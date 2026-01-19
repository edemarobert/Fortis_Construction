import express from 'express';
import { createProduct, updateProduct, deleteProduct, getAllProducts, getProductById, uploadImage } from '../controllers/productControllers';
import { admin, protect } from '../middleware/authMiddleware';

const router = express.Router();

router.get('/', protect, getAllProducts);
router.get('/:id', protect, getProductById);
router.post('/', admin, protect, createProduct);
router.delete('/:id', protect, admin, deleteProduct);
router.put('/:id', admin, updateProduct);
router.post('/upload', admin, protect,upload.single('image') ,uploadImage);