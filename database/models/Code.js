import mongoose from "mongoose";

const CodeSchema = new mongoose.Schema({
    code: {
        type: String,
    },
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'project',
        required: true,
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user'
    }
});

const Code = mongoose.model('Code', CodeSchema);

export default Code;
