import { handleMenuInteraction } from '../../../services/menu/menuEngine.js';

// Handles every `menu:*` button. Ids look like menu:<action>:<target>:<ownerId>.
export default { name: 'menu', execute: handleMenuInteraction };
