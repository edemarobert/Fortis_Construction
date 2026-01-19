import asyncHandler from 'express-async-handler';
import Product from '../models/productModel.js';

export const createProduct = asyncHandler( async (req, res) => {
   try {
    const product = new Product(req.body);
    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
   } catch (error) {
    res.status(400).json({message: "Error creating product", error: error.message})
   }
})

export const getAllProducts = asyncHandler( async (req, res) => {
    try {
        const {productType, category, keyword} = req.body;
        let query = {};
        if (productType) {
            query.productType = productType;
        }
        if (category) {
            query.category = category;
        }
        if (keyword) {
            query.name = { $regex: keyword, $options: 'i'}
        }

        const products = await Product.find(query).sort({createdAt: -1});
        res.status(200).json(products)
    } catch (error) {
        res.status(500).json({message: "Internal server error", error: error.message})
    }
})

export const getProductById = asyncHandler( async (req, res) => {
    try {
        const product = await Product.findById(req.params._id);
        if (product) {
            res.status(200).json(product)
        } else {
            res.status(404).json({message: "Product not found"});
        }
    } catch (error) {
        res.status(500).json({message: "Invalid Product", error: error.message})
    }
})

export const updateProduct = asyncHandler( async (req, res) => {
    try {
        const product = await Product.findById(req.params._id);
        if (product) {
            Object.assign(product, req.body);
            const updatedProduct = await product.save();
            res.status(200).json(updatedProduct);
        } else {
            res.status(404).json({message: "Product not found"});
        }
    } catch (error) {
        res.status(400).json({message: "Error updating product", error: error.message})
    }
})

export const deleteProduct = asyncHandler ( async (req, res) => {
    try {
        const product = await Product.findById(req.params._id);
        if (product) {
            await Product.deleteOne({ _id: req.params._id });
            res.status(200).json({message: "Product removed successfully"})
        } else {
            res.status(404).json({message: "Product not found"})
        }
    } catch (error) {
        res.status(500).json({message: "Internal server error", error: error.message})
    }
})


export const uploadImage = asyncHandler ( async (req, res) => {
    if (req.file) {
        res.send({imageUrl: req.file.path})
    } else {
        res.status(400).send({message: "No file upload"})
    }
})