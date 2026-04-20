from flask_socketio import emit, join_room, leave_room


def register_socket_events(socketio):
    @socketio.on("connect")
    def handle_connect():
        emit("connected", {"message": "Connected to dbt-studio"})

    @socketio.on("disconnect")
    def handle_disconnect():
        pass

    @socketio.on("join_run")
    def handle_join_run(data):
        run_id = data.get("run_id")
        if run_id:
            room = f"run_{run_id}"
            join_room(room)
            emit("joined", {"room": room, "run_id": run_id})

    @socketio.on("leave_run")
    def handle_leave_run(data):
        run_id = data.get("run_id")
        if run_id:
            room = f"run_{run_id}"
            leave_room(room)
            emit("left", {"room": room, "run_id": run_id})

    @socketio.on("subscribe_logs")
    def handle_subscribe_logs(data):
        run_id = data.get("run_id")
        if run_id:
            room = f"run_{run_id}"
            join_room(room)
            emit("subscribed", {"room": room})

    @socketio.on("unsubscribe_logs")
    def handle_unsubscribe_logs(data):
        run_id = data.get("run_id")
        if run_id:
            room = f"run_{run_id}"
            leave_room(room)
