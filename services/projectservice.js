import mongoose from 'mongoose';
import projectModel from '../database/models/ProjectModel.js';
import userModel from '../database/models/UserModel.js';

export const createProject = async ({ name, userId, adminName }) => {

    if (!name) {
        throw new Error('Name is required', name)
    }

    if (!userId) {
        throw new Error('User ID is required')
    }

    let project;
    try {
        project = await projectModel.create({
            name: name,
            admin: userId,
            adminName: adminName,
            users: [userId],
        })
    } catch (error) {
        if (error.code === 11000) {
            throw new Error('Project Name Already Exists')
        }
        throw error;
    }

    return project;
}


export const getAllProjectByUserId = async ({ userId }) => {

    if (!userId) {
        throw new Error("userId is required")
    }

    const allUserProjects = await projectModel.find({
        users: userId
    })

    return allUserProjects;
}

export const addUserToProject = async ({ projectId, users, userId }) => {
    // ---- Validation ----
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("Invalid Project ID");
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new Error("Invalid User ID");
    }

    if (!Array.isArray(users) || users.length === 0) {
        throw new Error("Users array is required");
    }

    if (users.some(id => !mongoose.Types.ObjectId.isValid(id))) {
        throw new Error("Invalid User ID in users array");
    }

    // ---- Verify admin in ONE query ----
    const project = await projectModel.findOne({
        _id: projectId,
        admin: userId
    });

    if (!project) {
        throw new Error("Only the Project Admin can add users");
    }

    // ---- Fetch full user objects ----
    const usersToAdd = await userModel.find(
        { _id: { $in: users } },
        { _id: 1, name: 1, email: 1, profileImage: 1 }
    );

    if (!usersToAdd.length) {
        throw new Error("No valid users found");
    }

    // ---- Convert to embedded objects ----
    const formattedUsers = usersToAdd.map(u => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        profileImage: u.profileImage
    }));

    // ---- Prevent duplicates ----
    const existingIds = project.users.map(u => u._id.toString());

    const uniqueUsers = formattedUsers.filter(
        u => !existingIds.includes(u._id.toString())
    );

    if (!uniqueUsers.length) {
        throw new Error("Users already exist in project");
    }

    // ---- Add users ----
    project.users.push(...uniqueUsers);
    await project.save();

    return project;
};

export const getProjectById = async ({ projectId }) => {

    if (!projectId) {
        throw new Error("projectId is required")
    }

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error('Invalid project ID')
    }

    const project = await projectModel.findOne({
        _id: projectId
    }).populate('users')

    return project;
}


export const deleteUserFromProject = async ({ adminId, userId, projectId }) => {
    try {

        if (!adminId || !userId || !projectId) {
            throw new Error('Admin ID, User ID, and Project ID are required');
        }

        const project = await projectModel.findById(projectId);

        if (!project) {
            throw new Error('Project not found');
        }

        console.log(project);

        if (project.admin.toString() !== adminId) {
            throw new Error('Only the admin can remove users from the project');
        }

        const updatedProject = await projectModel.findByIdAndUpdate(
            projectId,
            { $pull: { users: userId } },
            { new: true }
        );

        return updatedProject;

    } catch (error) {
        return {
            success: false,
            message: error.message || 'Failed to remove user from the project',
        };
    }
};

export const deleteProjectById = async ({ adminId, projectId }) => {
    try {
        if (!adminId || !projectId) {
            throw new Error('Admin ID and Project ID are required');
        }

        const project = await projectModel.findById(projectId);

        if (!project) {
            throw new Error('Project not found');
        }

        if (project.admin.toString() !== adminId) {
            throw new Error('Only the admin can delete the project');
        }

        await projectModel.findByIdAndDelete(projectId);

        return {
            message: 'Project deleted successfully',
        };

    } catch (error) {
        return {
            success: false,
            message: error.message || 'Failed to delete the project',
        };
    }
}

export const leaveRoom = async ({ userId, projectId }) => {
    try {

        if (!userId || !projectId) {
            throw new Error('User ID and Project ID are required');
        }

        const project = await projectModel.findById(projectId);
        if (!project) {
            throw new Error('Project not found');
        }

        if (!project.users.includes(userId)) {
            throw new Error('User is not a member of this project');
        }

        if (project.admin.toString() === userId) {
            throw new Error('Admin cannot leave the room. They can delete the room if needed');
        }

        const updatedProject = await projectModel.findByIdAndUpdate(
            projectId,
            { $pull: { users: userId } },
            { new: true }
        );

        return {
            message: 'User has successfully left the project',
            updatedProject: updatedProject
        };
    } catch (error) {
        return {
            success: false,
            message: error.message || 'Failed to leave the project',
        };
    }
};
