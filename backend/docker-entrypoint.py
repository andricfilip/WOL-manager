#!/usr/bin/env python3
"""
Docker entrypoint script - handles database initialization and migrations
"""

import sys
import os
import time
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import OperationalError

def wait_for_db(database_url, max_retries=30):
    """Wait for database to be ready"""
    print("Waiting for database to be ready...")
    
    for i in range(max_retries):
        try:
            engine = create_engine(database_url)
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            print("✓ Database is ready!")
            return True
        except OperationalError:
            print(f"Database not ready yet... ({i+1}/{max_retries})")
            time.sleep(2)
    
    print("✗ Database failed to become ready")
    return False

def create_admin_if_needed():
    """Create admin user if doesn't exist"""
    print("\n" + "="*60)
    print("Checking admin user...")
    print("="*60)
    
    try:
        # Import here to avoid circular imports
        sys.path.insert(0, os.path.dirname(__file__))
        from app import app, db
        from models import User
        
        with app.app_context():
            # On a completely fresh database the tables do not exist yet.
            # app.py creates them only when it starts, but this admin check
            # runs before that, so create them explicitly first.
            db.create_all()

            # Check if admin exists
            existing_admin = User.query.filter_by(username='admin').first()
            if not existing_admin:
                print("\n➜ Creating default admin user...")
                admin = User(
                    username='admin',
                    email='admin@example.com',
                    is_admin=True
                )
                admin.set_password('admin123')
                db.session.add(admin)
                db.session.commit()
                print("✓ Admin user created!")
                print("   Username: admin")
                print("   Password: admin123")
                print("   ⚠️  Change password after first login!")
            else:
                print("✓ Admin user already exists")
        
        return True
        
    except Exception as e:
        print(f"\n⚠️  Could not create admin user: {e}")
        print("You can create it manually later")
        return True  # Don't fail startup

def run_migrations(database_url):
    """Run database migrations"""
    print("\n" + "="*60)
    print("Running database migrations...")
    print("="*60)
    
    try:
        engine = create_engine(database_url)
        inspector = inspect(engine)
        
        # Check if computer table exists
        if 'computer' not in inspector.get_table_names():
            print("Database tables don't exist yet - will be created by app.py")
            return True
        
        # Check existing columns
        columns = [col['name'] for col in inspector.get_columns('computer')]
        print(f"Existing columns in 'computer' table: {columns}")
        
        needs_migration = False
        
        # Add status column if missing
        if 'status' not in columns:
            print("\n➜ Adding 'status' column...")
            with engine.connect() as conn:
                conn.execute(text(
                    "ALTER TABLE computer ADD COLUMN status VARCHAR(20) DEFAULT 'unknown'"
                ))
                conn.commit()
            print("✓ 'status' column added")
            needs_migration = True
        else:
            print("✓ 'status' column already exists")
        
        # Add last_checked column if missing
        if 'last_checked' not in columns:
            print("\n➜ Adding 'last_checked' column...")
            with engine.connect() as conn:
                conn.execute(text(
                    "ALTER TABLE computer ADD COLUMN last_checked TIMESTAMP"
                ))
                conn.commit()
            print("✓ 'last_checked' column added")
            needs_migration = True
        else:
            print("✓ 'last_checked' column already exists")
        
        # Add last_shutdown column if missing
        if 'last_shutdown' not in columns:
            print("\n➜ Adding 'last_shutdown' column...")
            with engine.connect() as conn:
                conn.execute(text(
                    "ALTER TABLE computer ADD COLUMN last_shutdown TIMESTAMP"
                ))
                conn.commit()
            print("✓ 'last_shutdown' column added")
            needs_migration = True
        else:
            print("✓ 'last_shutdown' column already exists")
        
        # Add SSH columns if missing
        ssh_columns = ['ssh_host', 'ssh_port', 'ssh_username', 'ssh_password']
        for col_name in ssh_columns:
            if col_name not in columns:
                print(f"\n➜ Adding '{col_name}' column...")
                with engine.connect() as conn:
                    if col_name == 'ssh_port':
                        conn.execute(text(
                            f"ALTER TABLE computer ADD COLUMN {col_name} INTEGER DEFAULT 22"
                        ))
                    elif col_name == 'ssh_password':
                        conn.execute(text(
                            f"ALTER TABLE computer ADD COLUMN {col_name} VARCHAR(500)"
                        ))
                    else:
                        conn.execute(text(
                            f"ALTER TABLE computer ADD COLUMN {col_name} VARCHAR(255)"
                        ))
                    conn.commit()
                print(f"✓ '{col_name}' column added")
                needs_migration = True
            else:
                print(f"✓ '{col_name}' column already exists")
        
        # Add os_type column if missing
        if 'os_type' not in columns:
            print("\n➜ Adding 'os_type' column...")
            with engine.connect() as conn:
                conn.execute(text(
                    "ALTER TABLE computer ADD COLUMN os_type VARCHAR(20) DEFAULT 'linux'"
                ))
                conn.commit()
            print("✓ 'os_type' column added")
            needs_migration = True
        else:
            print("✓ 'os_type' column already exists")
        
        # Add OS auto-detection metadata columns if missing
        os_detection_columns = {
            'os_detected': "VARCHAR(20)",
            'os_confidence': "INTEGER DEFAULT 0",
            'os_detected_at': "TIMESTAMP",
        }
        for col_name, col_type in os_detection_columns.items():
            if col_name not in columns:
                print(f"\n➜ Adding '{col_name}' column...")
                with engine.connect() as conn:
                    conn.execute(text(
                        f"ALTER TABLE computer ADD COLUMN {col_name} {col_type}"
                    ))
                    conn.commit()
                print(f"✓ '{col_name}' column added")
                needs_migration = True
            else:
                print(f"✓ '{col_name}' column already exists")

        # Add ssh_auto_login column if missing
        if 'ssh_auto_login' not in columns:
            print("\n➜ Adding 'ssh_auto_login' column...")
            with engine.connect() as conn:
                conn.execute(text(
                    "ALTER TABLE computer ADD COLUMN ssh_auto_login BOOLEAN DEFAULT false"
                ))
                conn.commit()
            print("✓ 'ssh_auto_login' column added")
            needs_migration = True
        else:
            print("✓ 'ssh_auto_login' column already exists")
        
        # Add created_by_id column if missing
        if 'created_by_id' not in columns:
            print("\n➜ Adding 'created_by_id' column...")
            with engine.connect() as conn:
                conn.execute(text(
                    'ALTER TABLE computer ADD COLUMN created_by_id INTEGER REFERENCES "user"(id)'
                ))
                conn.commit()
            print("✓ 'created_by_id' column added")
            needs_migration = True
        else:
            print("✓ 'created_by_id' column already exists")

        # Create room table and add layout columns to computer.
        if 'room' not in inspector.get_table_names():
            print("\n➜ Creating 'room' table...")
            with engine.connect() as conn:
                conn.execute(text("""
                    CREATE TABLE room (
                        id SERIAL PRIMARY KEY,
                        name VARCHAR(120) NOT NULL,
                        building VARCHAR(120),
                        floor VARCHAR(50),
                        description VARCHAR(500),
                        grid_cols INTEGER NOT NULL DEFAULT 5,
                        grid_rows INTEGER NOT NULL DEFAULT 5,
                        visibility VARCHAR(20) NOT NULL DEFAULT 'all',
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """))
                conn.commit()
            print("✓ 'room' table created")
            needs_migration = True
        else:
            print("✓ 'room' table already exists")

        room_columns = {
            'room_id': 'INTEGER REFERENCES room(id)',
            'room_x': 'INTEGER',
            'room_y': 'INTEGER',
        }
        for col_name, col_type in room_columns.items():
            if col_name not in columns:
                print(f"\n➜ Adding '{col_name}' column...")
                with engine.connect() as conn:
                    conn.execute(text(
                        f"ALTER TABLE computer ADD COLUMN {col_name} {col_type}"
                    ))
                    conn.commit()
                print(f"✓ '{col_name}' column added")
                needs_migration = True
            else:
                print(f"✓ '{col_name}' column already exists")

        with engine.connect() as conn:
            conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_computer_room_id ON computer (room_id)"
            ))
            conn.commit()

        # Check and migrate user table
        user_columns = [col['name'] for col in inspector.get_columns('user')]
        
        if 'can_view_groups' not in user_columns:
            print("\n➜ Adding 'can_view_groups' column to user...")
            with engine.connect() as conn:
                conn.execute(text(
                    'ALTER TABLE "user" ADD COLUMN can_view_groups BOOLEAN DEFAULT true'
                ))
                conn.commit()
            print("✓ 'can_view_groups' column added")
            needs_migration = True
        else:
            print("✓ 'can_view_groups' column already exists")
        
        if 'ssh_terminal_auto_login' not in user_columns:
            print("\n➜ Adding 'ssh_terminal_auto_login' column to user...")
            with engine.connect() as conn:
                conn.execute(text(
                    'ALTER TABLE "user" ADD COLUMN ssh_terminal_auto_login BOOLEAN DEFAULT false'
                ))
                conn.commit()
            print("✓ 'ssh_terminal_auto_login' column added")
            needs_migration = True
        else:
            print("✓ 'ssh_terminal_auto_login' column already exists")

        if 'default_room_id' not in user_columns:
            print("\n➜ Adding 'default_room_id' column to user...")
            with engine.connect() as conn:
                conn.execute(text(
                    'ALTER TABLE "user" ADD COLUMN default_room_id INTEGER REFERENCES room(id)'
                ))
                conn.execute(text(
                    'CREATE INDEX IF NOT EXISTS ix_user_default_room_id ON "user" (default_room_id)'
                ))
                conn.commit()
            print("✓ 'default_room_id' column added")
            needs_migration = True
        else:
            print("✓ 'default_room_id' column already exists")
        
        # Create computer_group table if missing
        if 'computer_group' not in inspector.get_table_names():
            print("\n➜ Creating 'computer_group' table...")
            with engine.connect() as conn:
                conn.execute(text("""
                    CREATE TABLE computer_group (
                        id SERIAL PRIMARY KEY,
                        name VARCHAR(120) UNIQUE NOT NULL,
                        description VARCHAR(500),
                        color VARCHAR(7) DEFAULT '#0066cc',
                        icon VARCHAR(50) DEFAULT 'fas fa-folder',
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """))
                conn.commit()
            print("✓ 'computer_group' table created")
            needs_migration = True
        else:
            print("✓ 'computer_group' table already exists")
        
        # Add allow_wake and allow_shutdown to computer_group if missing
        if 'computer_group' in inspector.get_table_names():
            group_columns = [col['name'] for col in inspector.get_columns('computer_group')]
            if 'allow_wake' not in group_columns:
                print("\n➜ Adding 'allow_wake' column to computer_group...")
                with engine.connect() as conn:
                    conn.execute(text(
                        "ALTER TABLE computer_group ADD COLUMN allow_wake BOOLEAN DEFAULT true"
                    ))
                    conn.commit()
                print("✓ 'allow_wake' column added")
                needs_migration = True
            if 'allow_shutdown' not in group_columns:
                print("\n➜ Adding 'allow_shutdown' column to computer_group...")
                with engine.connect() as conn:
                    conn.execute(text(
                        "ALTER TABLE computer_group ADD COLUMN allow_shutdown BOOLEAN DEFAULT true"
                    ))
                    conn.commit()
                print("✓ 'allow_shutdown' column added")
                needs_migration = True
        
        # Create group_computers M2M table if missing
        if 'group_computers' not in inspector.get_table_names():
            print("\n➜ Creating 'group_computers' table...")
            with engine.connect() as conn:
                conn.execute(text("""
                    CREATE TABLE group_computers (
                        group_id INTEGER REFERENCES computer_group(id),
                        computer_id INTEGER REFERENCES computer(id),
                        PRIMARY KEY (group_id, computer_id)
                    )
                """))
                conn.commit()
            print("✓ 'group_computers' table created")
            needs_migration = True
        else:
            print("✓ 'group_computers' table already exists")
        
        # Create uptime_log table if missing
        if 'uptime_log' not in inspector.get_table_names():
            print("\n➜ Creating 'uptime_log' table...")
            with engine.connect() as conn:
                conn.execute(text("""
                    CREATE TABLE uptime_log (
                        id SERIAL PRIMARY KEY,
                        computer_id INTEGER NOT NULL REFERENCES computer(id),
                        status VARCHAR(20) NOT NULL,
                        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """))
                conn.execute(text(
                    "CREATE INDEX ix_uptime_log_computer_id ON uptime_log (computer_id)"
                ))
                conn.execute(text(
                    "CREATE INDEX ix_uptime_log_timestamp ON uptime_log (timestamp)"
                ))
                conn.commit()
            print("✓ 'uptime_log' table created")
            needs_migration = True
        else:
            print("✓ 'uptime_log' table already exists")
        
        if needs_migration:
            print("\n✓ Database migration completed successfully!")
        else:
            print("\n✓ Database is already up to date!")
        
        return True
        
    except Exception as e:
        print(f"\n✗ Migration error: {e}")
        print("This is not critical - app will continue anyway")
        return True  # Don't fail startup on migration errors

def main():
    """Main entrypoint function"""
    print("\n" + "="*60)
    print("WOL Manager - Docker Entrypoint")
    print("="*60 + "\n")
    
    # Get database URL from environment
    database_url = os.environ.get('DATABASE_URL')
    if not database_url:
        print("✗ DATABASE_URL not set!")
        sys.exit(1)
    
    print(f"Database: {database_url.split('@')[1] if '@' in database_url else 'configured'}")
    
    # Wait for database
    if not wait_for_db(database_url):
        print("\n✗ Failed to connect to database")
        sys.exit(1)
    
    # Run migrations
    run_migrations(database_url)
    
    # Create admin user if needed
    create_admin_if_needed()
    
    print("\n" + "="*60)
    print("Starting Flask application...")
    print("="*60 + "\n")
    
    # Start the Flask app
    os.execvp('python', ['python', 'app.py'])

if __name__ == '__main__':
    main()
