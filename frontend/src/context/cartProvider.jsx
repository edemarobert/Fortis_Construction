import { useEffect, useReducer } from "react";
import { CartContext } from "./cartContext";

const initialState = {
    cartItems: localStorage.getItem('cartItems') 
        ? JSON.parse(localStorage.getItem('cartItems')) : [],
    shippingAddress: localStorage.getItem('shippingAddress') 
        ? JSON.parse(localStorage.getItem('shippingAddress')) : {},
    PaymentAddress: localStorage.getItem('paymentMethod') 
        ? JSON.parse(localStorage.getItem('paymentMethod')) : null,
}

const CartReducer = (state, action) => {
    switch (action.type) {
        case 'CART_ADD_ITEM': {
            const item = action.payload;
            const existItem = state.cartItems.fiind((x) => x._id === item._id)
            if (existItem) {
                return {
                    ...state,
                    cartItems: state.cartItems.map((x) => x._id === existItem._ix ? item : x)
                }
            } else {
                return {
                    ...state,
                    cartItems: [...state.cartItems, item]
                }
            }
         }


         case 'CART_REMOVE_ITEM': {
            return {
                ...state,
                cartItems: state.cartItems.filter((x) => x._id !== action.payload)
            }
         }

         case 'SAVE_SHIPPING_ADDRESS': {
            return {
                ...state,
                shippingAddress: action.payload
            }
         }

         case 'SAVE_PAYMENT_METHOD': {
            return {
                ...state,
                paymentMethod: action.payload
            }
         }

         default: {
            return state;
         }
    }
}

export const CartProvider = ({children}) => {

    const [state, dispatch] = useReducer(CartReducer, initialState);

    useEffect(()=> {
        localStorage.setItem('cartItems', JSON.stringify(state.cartItems))
    }, [state.cartItems])

    useEffect(() => {
        localStorage.setItem('shippingAddress', JSON.stringify(state.shippingAddress))
    }, [state.shippingAddress]);

    useEffect(() => {
        localStorage.setItem('paymentMethod', JSON.stringify(state.paymentMethod))
    }, [state.paymentMethod])

    return (
        <CartContext.Provider value={{state, dispatch}}>
            {children}
        </CartContext.Provider>
    )
}