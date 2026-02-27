import React, { Component } from 'react';

interface CounterProps {
  initialCount?: number;
  step?: number;
}

interface CounterState {
  count: number;
  isRunning: boolean;
}

class Counter extends Component<CounterProps, CounterState> {
  private intervalId: ReturnType<typeof setInterval> | null = null;

  static defaultProps = {
    initialCount: 0,
    step: 1,
  };

  constructor(props: CounterProps) {
    super(props);
    this.state = {
      count: props.initialCount ?? 0,
      isRunning: false,
    };
  }

  componentDidMount() {
    document.title = `Count: ${this.state.count}`;
  }

  componentDidUpdate(_prevProps: CounterProps, prevState: CounterState) {
    if (prevState.count !== this.state.count) {
      document.title = `Count: ${this.state.count}`;
    }
  }

  componentWillUnmount() {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
    }
  }

  handleIncrement = () => {
    this.setState((state) => ({ count: state.count + (this.props.step ?? 1) }));
  };

  handleDecrement = () => {
    this.setState((state) => ({ count: state.count - (this.props.step ?? 1) }));
  };

  handleReset = () => {
    this.setState({ count: this.props.initialCount ?? 0 });
  };

  handleToggleAuto = () => {
    if (this.state.isRunning) {
      if (this.intervalId !== null) clearInterval(this.intervalId);
      this.intervalId = null;
      this.setState({ isRunning: false });
    } else {
      this.intervalId = setInterval(() => {
        this.setState((state) => ({ count: state.count + (this.props.step ?? 1) }));
      }, 1000);
      this.setState({ isRunning: true });
    }
  };

  render() {
    const { count, isRunning } = this.state;
    return (
      <div className="counter">
        <h2>Count: {count}</h2>
        <button onClick={this.handleDecrement}>-</button>
        <button onClick={this.handleReset}>Reset</button>
        <button onClick={this.handleIncrement}>+</button>
        <button onClick={this.handleToggleAuto}>
          {isRunning ? 'Stop' : 'Auto'}
        </button>
      </div>
    );
  }
}

export default Counter;
