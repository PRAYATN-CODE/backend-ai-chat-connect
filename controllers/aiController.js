import { generateResult } from '../services/aiservice.js';
import { generateGrokResult } from '../services/grokService.js';

export const getResult = async (req, res) => {
    try {
        const { prompt } = req.query;
        const result1 = await generateResult(prompt);
        const result2 = await generateGrokResult(prompt);

        const result = {
            result1: result1,
            result2: result2
        };

        res.send({ data: result });

    } catch (error) {
        res.status(500).send({ message: error.message });
    }
}