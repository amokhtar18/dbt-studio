import os

from git import GitCommandError, InvalidGitRepositoryError, Repo


class GitService:
    @staticmethod
    def _get_repo(project_path):
        try:
            return Repo(project_path)
        except InvalidGitRepositoryError:
            raise ValueError(f"Not a git repository: {project_path}")

    @staticmethod
    def get_status(project_path):
        repo = GitService._get_repo(project_path)
        status = {
            "modified": [],
            "staged": [],
            "untracked": [],
            "deleted": [],
            "is_dirty": repo.is_dirty(untracked_files=True),
            "branch": repo.active_branch.name if not repo.head.is_detached else "HEAD detached",
        }

        for item in repo.index.diff(None):
            if item.change_type == "D":
                status["deleted"].append(item.a_path)
            else:
                status["modified"].append(item.a_path)

        for item in repo.index.diff("HEAD"):
            status["staged"].append(item.a_path)

        status["untracked"] = repo.untracked_files
        return status

    @staticmethod
    def stage_files(project_path, files):
        repo = GitService._get_repo(project_path)
        safe_files = []
        base = os.path.realpath(project_path)
        for f in files:
            full = os.path.realpath(os.path.join(project_path, f))
            if full.startswith(base + os.sep) or full == base:
                safe_files.append(f)
        if safe_files:
            repo.index.add(safe_files)
        return {"staged": safe_files}

    @staticmethod
    def commit(project_path, message):
        repo = GitService._get_repo(project_path)
        if not message:
            raise ValueError("Commit message is required")
        commit = repo.index.commit(message)
        return {
            "sha": commit.hexsha,
            "message": commit.message,
            "author": str(commit.author),
        }

    @staticmethod
    def get_branches(project_path):
        repo = GitService._get_repo(project_path)
        branches = []
        for branch in repo.branches:
            branches.append({
                "name": branch.name,
                "is_active": branch == repo.active_branch if not repo.head.is_detached else False,
            })
        return branches

    @staticmethod
    def checkout_branch(project_path, branch):
        repo = GitService._get_repo(project_path)
        try:
            repo.git.checkout(branch)
            return {"branch": branch, "success": True}
        except GitCommandError as e:
            raise ValueError(f"Failed to checkout branch: {str(e)}")

    @staticmethod
    def create_branch(project_path, name):
        repo = GitService._get_repo(project_path)
        try:
            new_branch = repo.create_head(name)
            new_branch.checkout()
            return {"branch": name, "success": True}
        except GitCommandError as e:
            raise ValueError(f"Failed to create branch: {str(e)}")

    @staticmethod
    def get_diff(project_path, file_path=None):
        repo = GitService._get_repo(project_path)
        try:
            if file_path:
                diff = repo.git.diff("--", file_path)
            else:
                diff = repo.git.diff()
            return {"diff": diff}
        except GitCommandError as e:
            return {"diff": "", "error": str(e)}

    @staticmethod
    def get_log(project_path, limit=50):
        repo = GitService._get_repo(project_path)
        commits = []
        for commit in repo.iter_commits(max_count=limit):
            commits.append({
                "sha": commit.hexsha,
                "short_sha": commit.hexsha[:7],
                "message": commit.message.strip(),
                "author": str(commit.author),
                "author_email": commit.author.email,
                "date": commit.committed_datetime.isoformat(),
            })
        return commits

    @staticmethod
    def pull(project_path):
        repo = GitService._get_repo(project_path)
        try:
            origin = repo.remotes.origin
            info = origin.pull()
            return {
                "success": True,
                "summary": [str(i.note) for i in info] if info else ["Up to date"],
            }
        except (GitCommandError, ValueError) as e:
            raise ValueError(f"Failed to pull: {str(e)}")

    @staticmethod
    def push(project_path):
        repo = GitService._get_repo(project_path)
        try:
            origin = repo.remotes.origin
            info = origin.push()
            return {
                "success": True,
                "summary": [str(i.summary) for i in info] if info else ["Pushed"],
            }
        except (GitCommandError, ValueError) as e:
            raise ValueError(f"Failed to push: {str(e)}")
