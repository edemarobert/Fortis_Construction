import express from 'express';
import { initiateMobileMoney, verifyPayment, verifySplitPayment, initiateCardPayment, validateCardPayment, verifySplitCardPayments  } from '../controllers/paymentControllers';
import {admin, protect} from '../middleware/authMiddleware'

const router = express.Router();

router.post('/initiate-mobile-payment', protect, initiateMobileMoney);
router.post('/initiate-card-payment', protect, initiateCardPayment);
router.get('/verify-mobile-payment/:tx_ref', protect, verifyPayment);
router.post('/verify-split-mobile-payments', protect, verifySplitPayment);
router.get('/verify-card-payment', protect, validateCardPayment);
router.post('/verify-split-card-payments', protect, verifySplitCardPayments);

export default router;