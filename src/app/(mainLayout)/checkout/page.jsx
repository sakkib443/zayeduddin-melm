"use client";
import { API_URL, API_BASE_URL } from '@/config/api';


import React, { useState, useEffect, Suspense } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { clearCart } from '@/redux/cartSlice';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
    LuShieldCheck, LuPackage, LuCreditCard, LuChevronLeft,
    LuBadgeCheck, LuSmartphone, LuLoader, LuArrowRight,
    LuTag, LuCheck, LuX, LuUser, LuMail, LuPhone, LuCopy,
    LuMapPin, LuShoppingBag
} from 'react-icons/lu';
import { useLanguage } from '@/context/LanguageContext';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';



const BKASH_NUMBER = '01714117701';

const CheckoutContent = () => {
    const { items: cartItems, totalAmount: cartTotal } = useSelector((state) => state.cart || { items: [], totalAmount: 0 });
    const searchParams = useSearchParams();
    const courseId = searchParams.get('courseId');
    const dispatch = useDispatch();
    const router = useRouter();
    const { language, t } = useLanguage();
    const bengaliClass = language === "bn" ? "hind-siliguri" : "";

    const [isSuccess, setIsSuccess] = useState(false);
    const [loading, setLoading] = useState(false); 
    const [pageLoading, setPageLoading] = useState(!!courseId);

    // Payment States
    const [paymentMethod] = useState('manual');
    const [manualMethod] = useState('bkash');
    const [paymentDetails, setPaymentDetails] = useState({
        senderNumber: '',
        transactionId: '',
        time: '',
        date: new Date().toISOString().split('T')[0]
    });

    const [checkoutItems, setCheckoutItems] = useState([]);
    const [totalValue, setTotalValue] = useState(0);

    // Coupon states
    const [couponCode, setCouponCode] = useState('');
    const [couponApplying, setCouponApplying] = useState(false);
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [discountAmount, setDiscountAmount] = useState(0);

    // Auth Check
    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            toast.error("Please login to proceed with payment");
            router.push(`/login?redirect=/checkout${courseId ? `?courseId=${courseId}` : ''}`);
        }
    }, [router, courseId]);

    // Handle single course or cart items
    useEffect(() => {
        if (courseId) {
            setPageLoading(true);
            const fetchCourse = async () => {
                try {
                    const res = await fetch(`${API_URL}/courses/${courseId}`);
                    const result = await res.json();
                    if (res.ok && result.data) {
                        const course = result.data;
                        const item = {
                            id: course._id || course.id,
                            title: course.title,
                            type: 'course',
                            price: course.price || (parseInt(course.fee?.replace(/[^\d]/g, '') || 0)),
                            image: course.thumbnail || course.image
                        };
                        setCheckoutItems([item]);
                        setTotalValue(item.price);
                    } else {
                        toast.error("Failed to load course details");
                        router.push('/courses');
                    }
                } catch (error) {
                    console.error("Error fetching course:", error);
                } finally {
                    setPageLoading(false);
                }
            };
            fetchCourse();
        } else {
            setCheckoutItems(cartItems);
            setTotalValue(cartTotal);
            setPageLoading(false);
        }
    }, [courseId, cartItems, cartTotal, router]);

    // Form state
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        phone: '',
        address: ''
    });

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user) {
            setFormData({
                fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name || '',
                email: user.email || '',
                phone: user.phone || '',
                address: user.address || ''
            });
        }
    }, []);

    const handleInputChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handlePaymentDetailChange = (e) => {
        setPaymentDetails({ ...paymentDetails, [e.target.name]: e.target.value });
    };

    // Apply Coupon Handler
    const handleApplyCoupon = async () => {
        if (!couponCode.trim()) {
            toast.error('Please enter a coupon code');
            return;
        }

        setCouponApplying(true);
        try {
            const res = await fetch(`${API_URL}/coupons/apply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: couponCode.trim(),
                    cartTotal: totalValue,
                    productType: checkoutItems[0]?.type || 'all'
                })
            });

            const data = await res.json();

            if (data.success && data.data?.valid) {
                setAppliedCoupon({
                    code: data.data.couponCode,
                    discountType: data.data.discountType,
                    discountValue: data.data.discountValue
                });
                setDiscountAmount(data.data.discount);
                toast.success(`Coupon applied! You save ৳${data.data.discount}`);
            } else {
                toast.error(data.message || 'Invalid coupon code');
            }
        } catch (error) {
            console.error('Coupon error:', error);
            toast.error('Failed to apply coupon');
        } finally {
            setCouponApplying(false);
        }
    };

    const removeCoupon = () => {
        setAppliedCoupon(null);
        setDiscountAmount(0);
        setCouponCode('');
        toast.success('Coupon removed');
    };

    const finalAmount = totalValue - discountAmount;

    const handlePlaceOrder = async (e) => {
        e.preventDefault();
        setLoading(true);

        const token = localStorage.getItem('token');
        const BASE_URL = API_URL;

        try {
            // Step 1: Create Order
            const orderData = {
                items: checkoutItems.map(item => ({
                    productId: item.id,
                    productType: item.type,
                    title: item.title,
                    price: item.price,
                    image: item.image
                })),
                paymentMethod: paymentMethod === 'manual' ? 'manual' : 'direct',
                paymentStatus: 'pending'
            };

            const orderRes = await fetch(`${BASE_URL}/orders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(orderData)
            });

            const orderResult = await orderRes.json();

            if (!orderRes.ok) {
                throw new Error(orderResult.message || 'Failed to create order');
            }

            const orderId = orderResult.data._id;

            if (paymentMethod === 'manual') {
                const manualPaymentData = {
                    method: manualMethod,
                    ...paymentDetails
                };

                const manualRes = await fetch(`${BASE_URL}/orders/${orderId}/manual-payment`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify(manualPaymentData)
                });

                if (!manualRes.ok) {
                    const errorData = await manualRes.json();
                    throw new Error(errorData.message || 'Failed to submit manual payment details');
                }

                toast.success('Payment submitted for verification! 🚀');
                setIsSuccess(true);
                if (!courseId) dispatch(clearCart());

                setTimeout(() => {
                    router.push('/dashboard/user/courses');
                }, 3000);

            } else {
                toast.success('Order placed! Redirecting...');
                setIsSuccess(true);
                if (!courseId) dispatch(clearCart());

                setTimeout(() => {
                    router.push('/dashboard/user/courses');
                }, 3000);
            }

        } catch (error) {
            console.error('Payment error:', error);
            toast.error(error.message || 'Payment failed');
        } finally {
            setLoading(false);
        }
    };

    if (pageLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0a0a0a]">
                <div className="flex flex-col items-center gap-4">
                    <LuLoader className="animate-spin text-[#021E14]" size={40} />
                    <p className="text-slate-500 font-normal uppercase tracking-widest text-[10px]">Preparing Secure Checkout...</p>
                </div>
            </div>
        );
    }

    if (isSuccess) {
        return (
            <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex flex-col items-center justify-center px-4">
                <div className="w-20 h-20 bg-emerald-50 dark:bg-[#021E14]/10 rounded-md flex items-center justify-center mb-6 border border-emerald-100 dark:border-[#021E14]/20">
                    <LuBadgeCheck className="text-[#021E14] text-4xl" />
                </div>
                <h1 className={`text-2xl font-bold text-slate-800 dark:text-white mb-3 ${bengaliClass}`}>
                    {language === 'bn' ? 'আদেশ সফল হয়েছে!' : 'Payment Successful!'}
                </h1>
                <p className={`text-slate-500 dark:text-slate-400 text-sm font-normal text-center max-w-sm mb-8 leading-relaxed ${bengaliClass}`}>
                    {language === 'bn'
                        ? 'আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে। ভেরিফিকেশনের পর কোর্সটি সক্রিয় হবে।'
                        : 'Your purchase is successful. Access will be granted shortly after verification.'}
                </p>
                <button
                    onClick={() => router.push('/dashboard/user/courses')}
                    className={`px-8 py-3 bg-[#021E14] text-white rounded-md font-normal text-sm uppercase tracking-widest hover:bg-[#021E14] transition-all flex items-center gap-3 ${bengaliClass}`}
                >
                    {language === 'bn' ? 'আমার কোর্সগুলো দেখুন' : 'Go to My Courses'} <LuArrowRight />
                </button>
            </div>
        );
    }

    if (checkoutItems.length === 0) {
        return (
            <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex flex-col items-center justify-center p-6 text-center">
                <div className="w-16 h-16 bg-slate-50 dark:bg-white/5 rounded-md flex items-center justify-center mb-6 border border-slate-100 dark:border-white/10">
                    <LuPackage className="text-slate-400 text-2xl" />
                </div>
                <h2 className={`text-xl font-bold text-slate-800 dark:text-white mb-6 ${bengaliClass}`}>
                    {language === 'bn' ? 'আপনার চেকআউট খালি' : 'No items to checkout'}
                </h2>
                <button onClick={() => router.push('/courses')} className={`px-8 py-3 bg-[#021E14] text-white rounded-md font-normal text-sm uppercase tracking-widest hover:bg-[#021E14] transition-all ${bengaliClass}`}>
                    Browse Courses
                </button>
            </div>
        );
    }

    const inputClass = "w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-md focus:border-[#021E14] focus:bg-white dark:focus:bg-white/10 outline-none transition-all text-sm text-slate-700 dark:text-white";
    const labelClass = `text-[10px] font-bold text-slate-400 mb-1 block uppercase tracking-widest ${bengaliClass}`;

    const copyBkashNumber = () => {
        navigator.clipboard?.writeText(BKASH_NUMBER);
        toast.success(language === 'bn' ? 'নম্বর কপি হয়েছে' : 'Number copied');
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#0a0a0a] py-6 lg:py-10">
            <div className="container mx-auto px-4 lg:px-16 max-w-6xl">

                {/* Header */}
                <div className="flex items-center gap-3 mb-5">
                    <button onClick={() => router.back()} className="w-9 h-9 flex items-center justify-center bg-white dark:bg-white/5 rounded-md border border-slate-200 dark:border-white/10 text-slate-400 hover:text-[#021E14] transition-all">
                        <LuChevronLeft size={18} />
                    </button>
                    <div>
                        <h1 className={`text-xl font-bold text-slate-800 dark:text-white outfit leading-tight ${bengaliClass}`}>
                            {language === 'bn' ? 'চেকআউট' : 'Secure Checkout'}
                        </h1>
                        <p className={`text-[10px] text-slate-500 uppercase tracking-[0.2em] ${bengaliClass}`}>
                            {language === 'bn' ? 'ভর্তি প্রক্রিয়া সম্পন্ন করুন' : 'Complete your enrollment'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-col lg:flex-row gap-5 items-start">
                    {/* Left: Form */}
                    <form onSubmit={handlePlaceOrder} className="flex-1 w-full bg-white dark:bg-white/5 p-5 rounded-md border border-slate-200 dark:border-white/10 shadow-sm space-y-5">

                        {/* Personal Details */}
                        <div>
                            <h2 className={`flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white mb-3 ${bengaliClass}`}>
                                <LuUser size={16} className="text-[#021E14] dark:text-emerald-400" />
                                {language === 'bn' ? 'ব্যক্তিগত তথ্য' : 'Personal Details'}
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'পুরো নাম' : 'Full Name'}</label>
                                    <input type="text" required name="fullName" value={formData.fullName} onChange={handleInputChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'ইমেইল' : 'Email'}</label>
                                    <input type="email" required name="email" value={formData.email} onChange={handleInputChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}</label>
                                    <input type="text" required name="phone" value={formData.phone} onChange={handleInputChange} className={inputClass} />
                                </div>
                            </div>
                        </div>

                        {/* Payment */}
                        <div className="pt-4 border-t border-slate-100 dark:border-white/5">
                            <h2 className={`flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white mb-3 ${bengaliClass}`}>
                                <LuSmartphone size={16} className="text-[#d12053]" />
                                {language === 'bn' ? 'পেমেন্ট (bKash)' : 'Payment (bKash)'}
                            </h2>

                            {/* bKash number */}
                            <div className="flex items-center gap-3 p-3 rounded-md border border-[#d12053]/20 bg-[#d12053]/5 mb-3">
                                <div className="w-10 h-10 rounded-md flex items-center justify-center bg-[#d12053] text-white font-bold text-xs shrink-0">
                                    bKash
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-lg font-bold text-slate-800 dark:text-white tracking-tight leading-tight">{BKASH_NUMBER}</p>
                                    <p className={`text-[11px] text-slate-500 dark:text-slate-400 ${bengaliClass}`}>
                                        {language === 'bn'
                                            ? 'পেমেন্ট — এই নম্বরে টাকা পাঠিয়ে নিচের তথ্য দিন'
                                            : 'Payment — pay to this number, then fill in the details below'}
                                    </p>
                                </div>
                                <button
                                    type="button" onClick={copyBkashNumber}
                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-[#d12053] hover:text-[#d12053] transition-all shrink-0"
                                >
                                    <LuCopy size={12} /> {language === 'bn' ? 'কপি' : 'Copy'}
                                </button>
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'সেন্ডার নম্বর' : 'Sender Number'}</label>
                                    <input type="text" required name="senderNumber" value={paymentDetails.senderNumber} onChange={handlePaymentDetailChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'ট্রানজেকশন আইডি' : 'Transaction ID'}</label>
                                    <input type="text" required name="transactionId" value={paymentDetails.transactionId} onChange={handlePaymentDetailChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'পেমেন্ট সময়' : 'Time'}</label>
                                    <input type="time" required name="time" value={paymentDetails.time} onChange={handlePaymentDetailChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{language === 'bn' ? 'পেমেন্ট তারিখ' : 'Date'}</label>
                                    <input type="date" required name="date" value={paymentDetails.date} onChange={handlePaymentDetailChange} className={inputClass} />
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit" disabled={loading}
                            className={`w-full py-3 bg-[#021E14] text-white rounded-md text-sm uppercase tracking-widest hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${bengaliClass}`}
                        >
                            {loading ? <LuLoader className="animate-spin" size={18} /> : (language === 'bn' ? 'ভর্তি নিশ্চিত করুন' : 'Confirm Enrollment')}
                            {!loading && <LuArrowRight size={18} />}
                        </button>
                    </form>

                    {/* Right: Summary */}
                    <div className="w-full lg:w-[340px] lg:sticky lg:top-6 order-first lg:order-last">
                        <div className="bg-white dark:bg-white/5 p-5 rounded-md border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
                            <h3 className={`text-sm font-bold text-slate-800 dark:text-white outfit ${bengaliClass}`}>
                                {language === 'bn' ? 'অর্ডার রিভিউ' : 'Order Summary'}
                            </h3>

                            <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                                {checkoutItems.map((item) => (
                                    <div key={item.id} className="flex gap-3 items-center">
                                        <div className="w-12 h-12 rounded-md overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-100 dark:border-white/5 shrink-0">
                                            <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className={`text-xs text-slate-800 dark:text-white leading-tight mb-1 line-clamp-2 ${bengaliClass}`}>{item.title}</h4>
                                            <span className="text-[8px] font-bold text-[#021E14] bg-[#021E14]/5 px-1.5 py-0.5 rounded-md uppercase tracking-widest">{item.type}</span>
                                        </div>
                                        <div className="text-slate-800 dark:text-white font-bold text-sm">৳{item.price?.toLocaleString()}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-white/5">
                                <input
                                    type="text" placeholder="Coupon Code" value={couponCode}
                                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                    className="flex-1 min-w-0 px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-md text-[11px] font-bold uppercase focus:border-[#021E14] outline-none"
                                />
                                {appliedCoupon ? (
                                    <button
                                        type="button" onClick={removeCoupon}
                                        className="px-3 py-2 bg-red-50 text-red-600 border border-red-100 font-bold text-[10px] rounded-md flex items-center gap-1"
                                    >
                                        <LuX size={12} /> Remove
                                    </button>
                                ) : (
                                    <button
                                        type="button" onClick={handleApplyCoupon} disabled={couponApplying}
                                        className="px-3 py-2 bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-bold text-[10px] rounded-md hover:bg-[#021E14] dark:hover:bg-[#021E14] dark:hover:text-white transition-all disabled:opacity-50"
                                    >
                                        {couponApplying ? <LuLoader className="animate-spin" size={12} /> : 'Apply'}
                                    </button>
                                )}
                            </div>

                            <div className="space-y-2 text-[11px] font-bold uppercase tracking-widest">
                                <div className="flex justify-between text-slate-400">
                                    <span>Subtotal</span>
                                    <span className="text-slate-900 dark:text-white">৳{totalValue.toLocaleString()}</span>
                                </div>
                                {discountAmount > 0 && (
                                    <div className="flex justify-between text-[#021E14] dark:text-emerald-400">
                                        <span>Discount{appliedCoupon?.code ? ` (${appliedCoupon.code})` : ''}</span>
                                        <span>-৳{discountAmount.toLocaleString()}</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-between items-center pt-3 border-t border-slate-100 dark:border-white/5">
                                <span className={`text-slate-800 dark:text-white font-bold uppercase text-xs ${bengaliClass}`}>
                                    {language === 'bn' ? 'মোট পেমেন্ট' : 'Total Amount'}
                                </span>
                                <span className="text-xl font-black text-[#021E14] dark:text-emerald-400 outfit">৳{finalAmount.toLocaleString()}</span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                                <LuShieldCheck className="text-[#10B981] shrink-0" size={16} />
                                <span className={bengaliClass}>
                                    {language === 'bn' ? '১০০% নিরাপদ পেমেন্ট। ভেরিফিকেশনের পর কোর্স চালু হবে।' : 'Secure payment. Access is granted after verification.'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const CheckoutPage = () => {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0a0a0a]">
                <div className="flex flex-col items-center gap-4">
                    <LuLoader className="animate-spin text-[#021E14]" size={40} />
                    <p className="text-slate-500 font-normal text-[10px]">Loading...</p>
                </div>
            </div>
        }>
            <CheckoutContent />
        </Suspense>
    );
};

export default CheckoutPage;

