import { Children, cloneElement } from 'react';
import './Tip.css';

export default function Tip({ label, children, placement = 'top' }) {
  const child = Children.only(children);
  const cls = [child.props.className, 'tip-wrap', `tip-${placement}`].filter(Boolean).join(' ');
  return cloneElement(child, {
    className: cls,
    'data-tip': label,
    title: undefined
  });
}
