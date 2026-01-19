import express from 'express';
import { addOrderItems, getDashboardStats, getMyOrders, getOrders, updateOrderToDelivered, getOrderById } from '../controllers/orderControllers.js';
import { admin, protect } from '../middleware/authMiddleware';

const router = express.Router();

router.get('/stats', protect, admin, getDashboardStats);
router.get('/myorders', protect, getMyOrders);
router.get('/:id', protect, getOrderById);
router.put('/:id/deliver', admin, protect, updateOrderToDelivered);
router.route('/').post(protect, addOrderItems).get(protect, admin, getOrders);

export default router;