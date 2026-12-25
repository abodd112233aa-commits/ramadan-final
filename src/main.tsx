import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import Host, { BuzzPage, ClosestPage, OrderPage } from './components/Host'

const page = new URLSearchParams(location.search).get('page')
const isHost = page === 'host' || /\/host\/?$/.test(location.pathname) || new URLSearchParams(location.search).get('host') === '1'
const isClosest = page === 'closest' || /\/closest\/?$/.test(location.pathname)
const isOrder = page === 'order' || /\/order\/?$/.test(location.pathname)
const isBuzz = page === 'buzz' || /\/buzz\/?$/.test(location.pathname)
// مقاس rem في شاشة العرض يتبع أبعاد التلفزيون، وهو صغير جداً على الجوال
if (isHost || isBuzz || isClosest || isOrder) document.documentElement.style.fontSize = '16px'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isOrder ? <OrderPage /> : isClosest ? <ClosestPage /> : isBuzz ? <BuzzPage /> : isHost ? <Host /> : <App />}</StrictMode>,
)
