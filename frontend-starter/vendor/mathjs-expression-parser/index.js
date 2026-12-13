import { evaluate } from 'mathjs/number';

// ISFRenderer captures this legacy method to evaluate render-pass dimensions.
// Keep its API while using the maintained, number-only mathjs implementation.
export default { eval: evaluate };
