/**
 * 图谱可视化组件
 * Graph Visualization Component
 *
 * 基于 vis-network 库实现力导向布局的知识图谱可视化：
 * - ForceAtlas2 物理引擎：自动排列节点，相关性强的节点靠得更近
 * - 支持缩放/平移/点击选择/拖拽
 * - 连线模式下高亮源节点
 * - 双击节点查看详情
 */

import React, { useEffect, useRef, useCallback } from 'react';
import { Network } from 'vis-network';
import type { KnowledgeNode, KnowledgeEdge as KEdge } from '../types';
import type { VisNode, VisEdge } from '../types';

/** 组件 Props */
interface Props {
  nodes: KnowledgeNode[];                    // 所有知识节点
  edges: KEdge[];                            // 所有连接边
  onSelectNode: (id: string) => void;       // 选中节点回调
  onSelectEdge: (id: string) => void;       // 选中边回调
  edgeMode: boolean;                         // 是否处于连线模式
  edgeSource: string | null;                // 连线模式下的源节点 ID
}

/** 节点默认字体样式 */
const NODE_FONT = { size: 14, face: 'Inter, sans-serif' };

export default function GraphView({ nodes, edges, onSelectNode, onSelectEdge, edgeMode, edgeSource }: Props) {
  /** 图谱容器 DOM 引用 */
  const containerRef = useRef<HTMLDivElement>(null);
  /** vis-network 实例引用 */
  const networkRef = useRef<Network | null>(null);

  /**
   * 将业务数据转换为 vis-network 格式
   * 连线模式下高亮源节点（加粗边框、黄色边框）
   */
  const buildGraphData = useCallback((): { nodes: VisNode[]; edges: VisEdge[] } => {
    const visNodes: VisNode[] = nodes.map(n => {
      const isSource = edgeSource === n.id;   // 连线模式下的源节点
      return {
        id: n.id,
        label: n.title,
        title: `<b>${n.title}</b><br/>Connections: ${n.connection_count || 0}`,
        color: {
          background: n.color,
          border: isSource ? '#FDCA6E' : n.color,          // 源节点用黄色边框
          highlight: {
            background: n.color,
            border: isSource ? '#FDCA6E' : '#fff',          // 悬停时白色边框
          },
        },
        x: n.x,
        y: n.y,
        font: NODE_FONT,
        borderWidth: isSource ? 3 : 1,                       // 源节点加粗边框
      };
    });

    const visEdges: VisEdge[] = edges.map(e => ({
      id: e.id,
      from: e.source_id,
      to: e.target_id,
      label: e.label,
      arrows: 'to',                                          // 目标端显示箭头
      color: '#6b6f8a',
      width: 1.5,
      smooth: { enabled: true, type: 'curvedCW', roundness: 0.2 },         // 顺时针弯曲连接线
      font: { size: 10, align: 'middle' },
    }));

    return { nodes: visNodes, edges: visEdges };
  }, [nodes, edges, edgeSource]);

  /** 初始化 vis-network 实例（仅执行一次） */
  useEffect(() => {
    if (!containerRef.current) return;

    const graphData = buildGraphData();

    // vis-network 配置项
    const options = {
      physics: {
        solver: 'forceAtlas2Based' as const,                 // ForceAtlas2 力导向布局算法
        forceAtlas2Based: {
          gravitationalConstant: -50,                         // 引力常数（负值=斥力，节点间相互排斥）
          centralGravity: 0.01,                               // 中心引力（避免节点飞散）
          springLength: 200,                                  // 弹簧自然长度
          springConstant: 0.08,                               // 弹簧刚度
          damping: 0.4,                                       // 阻尼系数（值越大布局越快稳定）
        },
        stabilization: { iterations: 150 },                   // 布局稳定化迭代次数
      },
      interaction: {
        hover: true,                                          // 启用悬停效果
        tooltipDelay: 200,                                    // 悬停提示延迟（毫秒）
        zoomView: true,                                       // 启用滚轮缩放
        dragView: true,                                       // 启用拖拽平移
        navigationButtons: false,                             // 不显示导航按钮
        keyboard: true,                                       // 启用键盘快捷键
      },
      layout: { improvedLayout: true },                       // 优化布局算法
      edges: {
        color: { color: '#6b6f8a', highlight: '#6c5ce7', hover: '#6c5ce7' },
        smooth: { enabled: true, type: 'curvedCW', roundness: 0.2 },
      },
    };

    const network = new Network(containerRef.current, graphData, options);
    networkRef.current = network;

    // 单击事件：选择节点或边
    network.on('click', (params: any) => {
      if (params.nodes.length > 0) {
        onSelectNode(params.nodes[0]);
      } else if (params.edges.length > 0) {
        onSelectEdge(params.edges[0]);
      }
    });

    // 双击事件：查看节点详情
    network.on('doubleClick', (params: any) => {
      if (params.nodes.length > 0) {
        onSelectNode(params.nodes[0]);
      }
    });

    // 拖拽结束事件：可用于同步节点位置到后端（当前已注释）
    network.on('dragEnd', async (params: any) => {
      if (params.nodes.length > 0) {
        const positions = network.getPositions(params.nodes);
        // TODO: 可将位置同步到后端以实现持久化
      }
    });

    // 组件卸载时销毁 network 实例（防止内存泄漏）
    return () => {
      network.destroy();
      networkRef.current = null;
    };
  }, []); // 空依赖数组 = 仅初始化一次

  /** 数据更新时，增量刷新图谱数据 */
  useEffect(() => {
    if (networkRef.current) {
      const data = buildGraphData();
      networkRef.current.setData(data);
    }
  }, [buildGraphData]);

  /** 连线模式切换时，更新 vis-network 编辑状态 */
  useEffect(() => {
    if (networkRef.current) {
      if (edgeMode) {
        networkRef.current.addNodeMode();     // 进入连线模式
      } else {
        networkRef.current.disableEditMode(); // 退出连线模式
      }
    }
  }, [edgeMode]);

  return (
    <div className="graph-container">
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
