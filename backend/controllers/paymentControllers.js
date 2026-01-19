import Flutterwave from 'flutterwave-node-v3'
import { generateTransactionReference } from '../utils/flwtxt_ref';
import asyncHandler from 'express-async-handler'
import dotenv from 'dotenv';

dotenv.config();
const flw = new Flutterwave(process.env.FLW_PUBLIC_KEY, process.env.FLW_SECRET_KEY)


//MOBILE MONEY PAYMENT
const MAX_AMOUNT_PER_TRANSACTION = 50000;

const splitPaymentAmount = (amount) => {
    const chunks = []
    let remaining = amount;

    while (remaining > 0) {
        if (remaining > MAX_AMOUNT_PER_TRANSACTION) {
            chunks.push(MAX_AMOUNT_PER_TRANSACTION);
            remaining = remaining - MAX_AMOUNT_PER_TRANSACTION;
        } else {
            chunks.push(remaining);
            remaining = 0;
        }
    }
    return chunks;
}

export const initiateMobileMoney = asyncHandler ( async (req, res) => {
    try {

        const {
            amount, 
            phone_number, 
            email, 
            tx_ref, 
            network
        } = req.body;


        if (amount > MAX_AMOUNT_PER_TRANSACTION) {
            const amuntChunks = splitPaymentAmount(amount);
            const baseRef = tx_ref;
            const paymentTransactions = [];
            for ( let i = 0; i < amuntChunks.length; i++) {
                paymentTransactions.push({
                    chunkIndex: i + 1,
                    totalChunks: amuntChunks.length,
                    tx_ref: `${baseRef}-chunk-${i + 1}`,
                    phone_number,
                    network,
                    email,
                    flw_id: null,
                })
            }

            const firstPayment = paymentTransactions[0];


            const payload = {
                phone_number: firstPayment.phone_number,
                network: firstPayment.network,
                amount: firstPayment.amount,
                currency: 'UGX',
                redirect_url: `http://localhost:5173/order/payment-progress/${firstPayment.tx_ref}/${paymentTransactions.length}`,
                email: firstPayment.email,
                tx_ref: firstPayment.tx_ref
            }
            const response = await flw.MobileMoney.uganda(payload);


            console.log("Flutterwave Mobile Money Response: ", JSON.stringify(response, null, 2));

            if (response && response.status === 'success') {
                console.log("Payment initiate successfuly wit tx_ref: ", firstPayment.tx_ref);

                if (response && response.meta.authorization && response.meta.authorization.mode === 'redirect') {
                    const authUrl = response.meta.authorization.redirect;
                    return res.status(200).json({
                        status: 'success',
                        redirectLink: authUrl,
                        isMultiplePayments: true,
                        paymentChunks: paymentTransactions,
                        baseRef: baseRef,
                        message:`Payment split into ${paymentTransactions.length} transactions of ${MAX_AMOUNT_PER_TRANSACTION}UGX each`
                    })
                }
            }

            console.error("flutterwave API Error or unexpected response: ", response);

            return res.status(400).json({
                status: 'Failed',
                message: response.message || "Invalid response from payment gateway"
            })
        } else {
            const payload = {
                phone_number,
                network,
                amount,
                currency: 'UGX',
                redirect_url: `http://localhost:5173/order/success/${tx_ref}`,
                email,
                tx_ref
            }

            const response = await flw.MobileMoney.uganda(payload);

            console.log("Flutterwave Mobile Money Response: ", JSON.stringify(response, null, 2));

            if ( response && response.status === 'success') {
                console.log("Payment initiated successfully with tx_ref:", tx_ref);

                if (response.meta && response.meta.authorization && response.meta.authorization.mode === 'redirect') {
                    const authUrl = response.meta.authorization.redirect;
                    return res.json({
                        status: 'success',
                        redirectLink: authUrl,
                        flw_id: flw_id,
                        isMultiplePayments: false
                    })
                }
            }

            console.error("Flutterwave API Error or Unexpected Response:", response);

            return res.status(400).json({
                status: 'failed',
                message: response.message || 'Invalid response from payment gateway'
            })
            
        }
    } catch (error) {
        console.error("Payment initiation failed:", error);
        res.status(500).json({message: "Payment initiation failed", error: error.message})
    }
})


export const verifyPayment = asyncHandler ( async (req, res) => {
    try {
        const {tx_ref} = req.params;

        const response = await flw.Transaction.verify({id: tx_ref});

        console.log("Flutterwave Verification Response Status:", response.status);
        console.log("Flutterwave Transaction Status:", response.data.status);

        if (response.status === 'success' && response.data.status === 'successful' && response.data.currency === 'UGX') {
            console.log(`Verification SUCCESS for tx_ref: ${tx_ref}`);
            res.status(200).json({status: 'verified', message: "Payment confirmed and recorded"})
        } else {
            console.error(`Verification FAILED for tx_ref: ${tx_ref}. Status: ${response.data.status}`);
            res.status(400).json({status: 'error', message: "Payment verification failed or amount mismatch."})
        }
    } catch (error) {
        console.error("Error during payment verification: ", error.message);
        res.status(500).json({status: 'error', message: 'Verification server error'})
        
    }
})


export const verifySplitPayment = asyncHandler ( async (req, res) => {
    try {
        const {baseRef, paymentChunks} = req.body;
        const verificationResults = [];
        let totalVerified = 0;

        for (const chunk of paymentChunks) {
            try {
                if (!chunk.tx_ref) {
                    verificationResults.push({
                        tx_ref: chunk.tx_ref,
                        verified: false,
                        amount: chunk.amount,
                        reason: "No tx_ref available for verification"
                    })
                    continue;
                }

                console.log(`Verifying chunk ${chunk.chunkIndex} with tx_ref: ${chunk.tx_ref}`);

                const response = await flw.Transaction.verify({id: chunk.tx_ref});
                
                if (response.status === 'success' && response.data.status === 'successful') {
                    verificationResults.push({
                        tx_ref: chunk.tx_ref,
                        verified: true,
                        amount: chunk.amount
                    })
                    totalVerified++;
                } else {
                    verificationResults.push({
                        tx_ref: chunk.tx_ref,
                        verified: false,
                        amount: chunk.amount,
                        reason: response.data.status
                    })
                }
            } catch (error) {
                console.error(`Verification error for chunk:`, error.message);
                verificationResults.push({
                    tx_ref: chunk.tx_ref,
                    verified: false,
                    amount: chunk.amount,
                    reason: error.message
                })
                
            }
        }
        
        const allVerified = totalVerified === paymentChunks.length;

        res.status(200).json({
            status: allVerified ? 'verified': 'partial',
            baseRef: baseRef,
            totalChunks: paymentChunks.length,
            verifiedChunks: totalVerified,
            verificationResults: verificationResults,
            message: allVerified ? 'All payment chunks verified successfully.' : `${totalVerified} of ${paymentChunks.length} chunks verified.`
        })
    } catch (error) {
        console.error("Error verifying split payment:", error.message);
        res.status(500).json({status: 'error', message: 'Error verifying split payment.'})
    }
})

// CARD PAYMENT

const MAX_CARD_PAYMENT = 500000;
const splitCardPayment = (amount) => {
    const chunks = []
    let remaining = amount;

    while (remaining > 0) {
        if (remaining > MAX_CARD_PAYMENT) {
            chunks.push(MAX_CARD_PAYMENT);
            remaining = remaining - MAX_CARD_PAYMENT;
        } else {
            chunks.push(remaining);
            remaining = 0;
        }
    }
    return chunks;
}

export const initiateCardPayment = asyncHandler ( async (req, res) => {
    try {
        const {
            amount,
            email,
            tx_ref,
            card_number,
            cvv,
            expiry_month,
            expiry_year,
            fullname,
            currency = 'UGX'
        } = req.body;

        if (amount > MAX_CARD_PAYMENT) {
            const amountChunk = splitCardPayment(amount);
            const baseRef = tx_ref;
            const paymentTransactionsCard = [];

            for ( let i = 0; i < amountChunk.length; i ++) {
                paymentTransactionsCard.push({
                    chunkIndex: i++,
                    totalChunks: amountChunk.length,
                    tx_ref: `${baseRef}-chunk-${i++}`,
                    card_number,
                    cvv,
                    expiry_month,
                    expiry_year,
                    fullname,
                    email,
                })
            }

            const firtCardPayment = paymentTransactionsCard[0];

            const payload = {
                card_number: firtCardPayment.card_number,
                cvv: firtCardPayment.cvv,
                expiry_month: firtCardPayment.expiry_month,
                expiry_year: firtCardPayment.expiry_year,
                currency,
                email: firtCardPayment.email,
                fullname: firtCardPayment.fullname,
                tx_ref: firtCardPayment.tx_ref,
                redirect_url: `http://localhost:5173/order/success/${tx_ref}`,
                authorization: {
                    mode: "pin" // Required for most African cards
                },
                pin: req.body.pin
            }

            const response = await flw.Charge.card(payload);

            
        console.log("Flutterwave Card Charge Response:", JSON.stringify(response, null, 2));

        if ( response && response.status === "success") {

            if (response.meta.authorization.mode === "otp") {
                return res.status(200).json({
                    status: 'otp_required',
                    flw_ref: response.data.flw.ref,
                    message: "OTP required to complete payment"
                })
            }

            if (response.meta.authorization.mode === 'redirect') {
                return res.status(200).json({
                    status: "redirect",
                    redirectLink: response.meta.authorization.redirect,
                    isMultipleCardPayments: true,
                    paymentChunks: paymentTransactionsCard,
                    baseRef: baseRef,
                    message: `Payment split into ${paymentTransactionsCard.length} transactions of ${MAX_CARD_PAYMENT}UGX each`
                })
            }

            return res.status(200).json({
                status: 'success', 
                message: 'Card payment initiated successfully'
            })
        }

        return res.status(400).json({
            status: 'failed',
            message: response.message || "Card payment failed"
        })

        } else {
           const payload = {
                card_number,
                cvv,
                expiry_month,
                expiry_year,
                email,
                fullname,
                currency,
                redirect_url: `http://localhost:5173/order/success/${tx_ref}`,
                authorization: {
                    mode: "pin" // Required for most African cards
                },
                pin: req.body.pin
           }

           const response = await flw.Charge.card(payload);

           if (response && response.status === 'success') {
            
                if (response.meta.authorization.mode === 'otp') {
                    return res.status(200).json({
                        status: 'otp_required',
                        flw_ref: response.data.flw.ref,
                        message: "OTP required to complete payment"
                    })
                }

                if (response.meta.authorization.mode === 'redirect') {
                    return res.status(200).json({
                        status: "redirect",
                        redirectLink: response.meta.authorization.redirect,
                        isMultipleCardPayments: false,
                        flw_id: flw_id
                    })
                }

                return res.status(200).json({
                    status: 'success', 
                    message: 'Card payment initiated successfully'
                })
           }


           return res.status(400).json({
            status: 'failed',
            message: response.message || "Single card payment failed"
        })

        }
    
    } catch (error) {
        console.error("Card payment initiation error:", error.message);
        res.status(500).json({
            status: 'error',
            message: "Card payment initiation failed",
            error: error.message
        })
    }
})

export const validateCardPayment = asyncHandler ( async (req, res) => {
    try {
        const {flw_ref, otp} = req.body;

        const response = await flw.Charge.validate({
            flw_ref,
            otp
        })

        console.log("OTP Validation Response:", JSON.stringify(response, null, 2));
        console.log("Flutterwave Transaction Status:", response.data.status);

        if (response.status === 'success' ) {
            console.log(`Verification SUCCESS for tx_ref: ${flw_ref}`);
            return res.status(200).json({
                status: 'success',
                message: "Payment validated successfully"
            })
        } else {
            console.error(`Verification FAILED for tx_ref: ${flw_ref}. Status: ${response.data.status}`);
            return res.status(400).json({
                status: 'failed',
                message: response.message || "OTP validation failed"
            })
        }

    } catch (error) {
        console.error("OTP validation error:", error.message);
        res.status(500).json({
            status: "error",
            message: "OTP validation failed",
            error: error.message
        }); 
    }
})


export const verifySplitCardPayments = asyncHandler( async (req, res) => {
    try {
        const {baseRef, paymentCardChunks} = req.body;
        const verificationCardResults = [];
        let totalCardVerified = 0

        for (const cardChunk of paymentCardChunks) {
            try {
                if (!cardChunk.tx_ref) {
                    verificationCardResults.push({
                        tx_ref: cardChunk.tx_ref,
                        verified: false,
                        amount: cardChunk.amount,
                        reason: "No tx_ref available for verification"
                    })
                    continue;
                }

                console.log(`Verifying chunk ${cardChunk.chunkIndex} with tx_ref: ${cardChunk.tx_ref}`);
                
                const response = await flw.Charge.validate({
                    flw_ref,
                    otp
                });

                if (response && response.status === 'success' && response.data.status === 'successful') {
                    verificationCardResults.push({
                        tx_ref: cardChunk.tx_ref,
                        verified: true,
                        amount: cardChunk.amount
                    })
                    totalCardVerified++;
                } else {
                    verificationCardResults.push({
                        tx_ref: cardChunk.tx_ref,
                        verified: false,
                        amount: cardChunk.amount,
                        reason: response.data.status
                    })
                }
            } catch (error) {
                console.error(`Verification of card payment chunk failed:`, error.message);
                verificationCardResults.push({
                    tx_ref: cardChunk.tx_ref,
                    verified: false,
                    amount: cardChunk.amount,
                    reason: error.message
                })
            }
        }

        const allVerifiedCardPayments = totalCardVerified === paymentCardChunks.length;

        res.json(200).json({
            status: allVerified ? 'verified' : 'partial',
            baseRef: baseRef,
            totalChunks: paymentCardChunks.length,
            verifiedChunks: allVerifiedCardPayments,
            verificationCardResults: verificationCardResults,
            message: allVerified ? 'All payments chunks verified successfully' : `${allVerifiedCardPayments} of ${paymentCardChunks.length} chunks verified`
        })
    } catch (error) {
        console.error("Card payment verification error:", error.message);
        res.status(500).json({
            status: 'error',
            message: "Card payment initiation failed",
            error: error.message
        })
    }
})