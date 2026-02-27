import React, { Component } from 'react';

interface User {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string;
}

interface UserCardProps {
  userId: number;
  onSelect?: (user: User) => void;
}

interface UserCardState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

class UserCard extends Component<UserCardProps, UserCardState> {
  constructor(props: UserCardProps) {
    super(props);
    this.state = {
      user: null,
      loading: true,
      error: null,
    };
  }

  componentDidMount() {
    this.fetchUser(this.props.userId);
  }

  componentDidUpdate(prevProps: UserCardProps) {
    if (prevProps.userId !== this.props.userId) {
      this.fetchUser(this.props.userId);
    }
  }

  async fetchUser(userId: number) {
    this.setState({ loading: true, error: null });
    try {
      // Simulated fetch
      const user: User = {
        id: userId,
        name: `User ${userId}`,
        email: `user${userId}@example.com`,
      };
      this.setState({ user, loading: false });
    } catch (err) {
      this.setState({ error: 'Failed to load user', loading: false });
    }
  }

  handleClick = () => {
    const { user } = this.state;
    if (user && this.props.onSelect) {
      this.props.onSelect(user);
    }
  };

  render() {
    const { user, loading, error } = this.state;

    if (loading) return <div className="loading">Loading...</div>;
    if (error) return <div className="error">{error}</div>;
    if (!user) return null;

    return (
      <div className="user-card" onClick={this.handleClick}>
        {user.avatarUrl && <img src={user.avatarUrl} alt={user.name} />}
        <h3>{user.name}</h3>
        <p>{user.email}</p>
      </div>
    );
  }
}

export default UserCard;
