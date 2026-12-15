import { createApp } from '../server/index';

const { app, db, zerodrop } = createApp();

export { app, db, zerodrop };
export default app;
