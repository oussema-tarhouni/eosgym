import client from './client';

export const storeApi = {
  products: () => client.get('/store/products'),
  checkout: (items: { product_id: number; quantity: number }[]) => client.post('/store/orders', { items }),
  myOrders: () => client.get('/store/orders/mine'),
};
