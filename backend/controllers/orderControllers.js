import asyncHandler from 'express-async-handler';
import Order from '../models/orderModel.js';
import Product from '../models/productModel.js';
import User from '../models/userModel.js';



export const getOrders = asyncHandler ( async (req, res) => {
   try {
    const orders = await Order.find({}).populate('user', 'id name email').res.json(orders);
   } catch (error) {
    res.status(500).json({message: "Internal server error", error: error.message})
   }
})



export const updateOrderToDelivered = asyncHandler ( async (req, res) => {
    try {
        const order = await Order.findById(req.params._id);
        if (order) {
            order.isDelivered = true;
            order.deliveredAt = Date.now();
            
            const updatedOrder = await order.save();
            res.json(updatedOrder);
        } else {
            res.status(404).json({message: "Order not found"})
        }
    } catch (error) {
        res.status(400).json({message: "Update failed", error: error.message})
    }
})



export const getMyOrders = asyncHandler ( async (req, res) => {
    try {
        const orders = await Order.find({user: req.user._id}).sort({createdAt: -1});
        res.json(orders)
    } catch (error) {
        res.status(500).json({message: "Internal server error", error: error.message})
    }
})




export const getOrderById = asyncHandler ( async (req, res) => {
    try {
        const order = await Order.findById(req.params._id).populate('user', 'name email');
        if (order) {
            const isOwner = order.user._id.toString() === req.user._id.toString();
            const isAdmin = req.user.isAdmin;

            if (isOwner || isAdmin) {
                res.status(200).json(order);
            } else {
                res.status(401).json({message: 'Not authorised to view this order'})
            }
        } else {
            res.status(404).json({message: "Order not found"})
        }
    } catch (error) {
        res.status(500).json({message: "Internal server error", error: error.message});
    }
})




export const addOrderItems = asyncHandler ( async (req, res) => {
    const {
        orderItems, 
        shippingAddress, 
        paymentMethod, 
        itemsPrice, 
        shippingPrice, 
        totalPrice
    } = req.body

    if (orderItems && orderItems.length === 0) {
        return res.status(400).json({message: "No order items"})
    }

    const order = new Order({
        orderItems: orderItems.map((x) => ({
            ...x,
            product: x.product,
            _id: undefined
        })),
        user: req.user._id,
        shippingAddress,
        paymentMethod,
        itemsPrice,
        shippingPrice,
        totalPrice,
    });

    const createdOrder = await Order.save();
    res.status(201).json(createdOrder);
})

export const getDashboardStats = asyncHandler ( async (req, res) => {
    const totalOrders = await Order.countDocuments();
    const totalUsers = await User.countDocuments({isAdmin: false});

    const revenueData = await Order.aggregate([
        {$match: {isPaid: true}},
        {$group: {_id: null, totalRevenue: {$sum: "$totalPrice"}}}
    ])

    const monthlyData = await Orders.aggregate([
        {$match: {isPaid: true}},
        {$group: {
            _id: {$month: "$createdAt"},
            revenue: {$sum: "$totalPrice"}
        }},
        {$sort: {"_id": 1}}
    ])

    const categoryBreakdown= await Order.aggregate([
        {$unwind: "$orderItems"},
        {$lookup: {
            from: "products",
            localFields: "orderItems.product",
            foreignField: "_id",
            as: "productDetails"
        }},
        {$unwind: "$productDetails"},
        {$group: {
            _id: "productDetails.category",
            count: {$sum: 1}
        }}
    ])

    const conversionRate = totalUsers > 0 ? ((totalOrders / totalUsers) * 100).toFixed(2) : 0;
    
    res.json({
        totalOrders,
        totalUsers,
        totalRevenue: revenueData[0]?.totalRevenue || 0,
        monthlyData: monthlyData.map(data => ({month: data._id, revenue: data.revenue})),
        categoryBreakdown: categoryBreakdown.map(c => ({name: c._id, count: c.count})),
        revenueTrend: "",
        ordersTrend: "",
        usersTrend: "",
        conversionRate
    })
})