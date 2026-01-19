import { useState } from "react";
import { AuthContext } from "./authContext";
import axios from 'axios';


export const AuthProvider = ({children}) => {


    const [userInfo, setUserInfo] = useState(localStorage.getItem('userInfo') ? JSON.parse(localStorage.getItem('userInfo')) : null);

    const login = async (email, password) => {
        const {data} = await axios.post('http://localhost:5000/api/users/login', {email, password});
        setUserInfo(data);
        localStorage.setItem('userInfo', JSON.stringify(data));
    }

    const signUp = async (name, email, password) => {
        try {
            const {data} = await axios.post('http://localhost:5000/api/users/signup', {name, email, password});
            setUserInfo(data);
            localStorage.setItem('userInfo', JSON.stringify(data));
            return data;
        } catch (error) {
            console.error(error);
            
        }
    }

    const logout = () => {
        setUserInfo(null);
        localStorage.removeItem('userInfo')
    }

    return (
        <AuthContext.Provider value={{userInfo, login, logout, setUserInfo, signUp}}>
            {children}
        </AuthContext.Provider>
    )
}